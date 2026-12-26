const HOLD_WINDOW_MS = 72 * 60 * 60 * 1000;
const INITIAL_ITEMS = ['saw', 'drill'];
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();
  let nextHoldNumber = 1;

  for (const itemId of INITIAL_ITEMS) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      holds: []
    });
  }

  function makeHoldId() {
    const id = `hold-${String(nextHoldNumber).padStart(12, '0')}`;
    nextHoldNumber += 1;
    return id;
  }

  function compareHolds(a, b) {
    if (a.placedAt !== b.placedAt) return a.placedAt - b.placedAt;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  }

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort(compareHolds);
  }

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'ready') || null;
  }

  function applyExpiry(item, now) {
    let current = readyHold(item);

    while (current && now >= current.expiresAt) {
      const endedAt = current.expiresAt;
      current.status = 'expired';

      const next = waitingHolds(item)[0];
      if (next) {
        next.status = 'ready';
        next.readyAt = endedAt;
        next.expiresAt = endedAt + HOLD_WINDOW_MS;
        item.state = 'set aside';
        current = next;
      } else {
        item.state = 'available';
        item.borrower = null;
        current = null;
      }
    }
  }

  function getItemAndApplyExpiry(itemId) {
    const item = items.get(itemId);
    if (!item) return null;
    applyExpiry(item, clock.now());
    return item;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !MEMBERS.has(memberId)) return false;

    const now = clock.now();
    applyExpiry(item, now);

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'set aside') {
      const ready = readyHold(item);
      if (ready && ready.memberId === memberId) {
        ready.status = 'fulfilled';
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
      return false;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) return;

    const now = clock.now();
    applyExpiry(item, now);

    if (item.state !== 'lent') return;

    item.borrower = null;

    const next = waitingHolds(item)[0];
    if (next) {
      next.status = 'ready';
      next.readyAt = now;
      next.expiresAt = now + HOLD_WINDOW_MS;
      item.state = 'set aside';
    } else {
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;

    const now = clock.now();
    applyExpiry(item, now);

    if (!MEMBERS.has(memberId)) return 404;
    if (item.state === 'available') return 409;

    const hasActiveHold = item.holds.some(
      hold =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
    );

    if (hasActiveHold) return 409;

    item.holds.push({
      id: makeHoldId(),
      memberId,
      status: 'waiting',
      placedAt: now,
      readyAt: null,
      expiresAt: null
    });

    return 201;
  }

  function tick() {
    const now = clock.now();
    for (const item of items.values()) {
      applyExpiry(item, now);
    }
  }

  function status(itemId) {
    const item = getItemAndApplyExpiry(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = getItemAndApplyExpiry(itemId);
    if (!item || item.state !== 'set aside') return null;

    const ready = readyHold(item);
    return ready ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = getItemAndApplyExpiry(itemId);
    if (!item) return [];
    return waitingHolds(item).map(hold => hold.memberId);
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting
  };
}
