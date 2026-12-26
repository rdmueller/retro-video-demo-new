export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const id of ['saw', 'drill']) {
    items.set(id, {
      id,
      state: 'available',
      borrower: null,
      holds: [],
    });
  }

  let nextHoldSeq = 1;

  function nowMs() {
    return Number(clock.now());
  }

  function expiryFrom(ms) {
    const d = new Date(ms);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const day = d.getUTCDate();

    const expiry = new Date(0);
    expiry.setUTCHours(0, 0, 0, 0);
    expiry.setUTCFullYear(y, m, day + 4);
    return expiry.getTime();
  }

  function sortHolds(holds) {
    return holds.slice().sort((a, b) => {
      if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
      return a.seq - b.seq;
    });
  }

  function waitingHolds(item) {
    return sortHolds(item.holds.filter((h) => h.status === 'waiting'));
  }

  function readyHold(item) {
    return item.holds.find((h) => h.status === 'ready') || null;
  }

  function activeHoldFor(item, memberId) {
    return (
      item.holds.find(
        (h) =>
          h.memberId === memberId &&
          (h.status === 'waiting' || h.status === 'ready')
      ) || null
    );
  }

  function advanceQueue(item, now) {
    const next = waitingHolds(item)[0];
    item.borrower = null;

    if (next) {
      next.status = 'ready';
      next.expiresAt = expiryFrom(now);
      item.state = 'set_aside';
    } else {
      item.state = 'available';
    }
  }

  function processDue(item, now) {
    while (true) {
      const ready = readyHold(item);
      if (!ready || ready.expiresAt === null || now < ready.expiresAt) {
        break;
      }

      ready.status = 'expired';

      if (item.state === 'set_aside') {
        advanceQueue(item, now);
      }
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    const now = nowMs();
    processDue(item, now);

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'set_aside') {
      const ready = readyHold(item);
      if (ready && ready.memberId === memberId) {
        ready.status = 'fulfilled';
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) return;

    if (item.state !== 'lent') return;

    const now = nowMs();
    item.borrower = null;
    advanceQueue(item, now);
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    const now = nowMs();
    processDue(item, now);

    if (activeHoldFor(item, memberId)) return 200;

    if (item.borrower === memberId) return 409;
    if (item.state === 'available') return 409;
    if (item.state === 'unavailable') return 409;

    if (item.state !== 'lent' && item.state !== 'set_aside') return 409;

    const seq = nextHoldSeq++;
    item.holds.push({
      id: `h_${seq}`,
      seq,
      itemId,
      memberId,
      status: 'waiting',
      createdAt: now,
      expiresAt: null,
    });

    return 201;
  }

  function tick() {
    const now = nowMs();
    for (const item of items.values()) {
      processDue(item, now);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return undefined;

    if (item.state === 'lent') return 'lent';
    if (item.state === 'set_aside') return 'set aside';
    if (item.state === 'unavailable') return 'unavailable';
    return 'available';
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set_aside') return null;

    const ready = readyHold(item);
    return ready ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return waitingHolds(item).map((h) => h.memberId);
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting,
  };
}
