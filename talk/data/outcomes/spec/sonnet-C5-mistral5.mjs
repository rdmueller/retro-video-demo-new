export function create(clock) {
  const HOLD_DURATION = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      ready: null,
      waiting: []
    });
  }

  let nextHoldId = 1;

  function serveNext(item, now) {
    item.borrower = null;
    item.ready = null;

    const hold = item.waiting.shift();
    if (!hold) {
      item.state = 'available';
      return;
    }

    hold.status = 'ready';
    hold.expiresAt = now + HOLD_DURATION;
    item.ready = hold;
    item.state = 'set aside';
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state !== 'set aside' || !item.ready) return false;

    const hold = item.ready;
    if (hold.memberId !== memberId || clock.now() >= hold.expiresAt) {
      return false;
    }

    hold.status = 'fulfilled';
    item.ready = null;
    item.state = 'lent';
    item.borrower = memberId;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    serveNext(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;
    if (item.state === 'available') return 409;
    if (item.state === 'lent' && item.borrower === memberId) return 409;

    const alreadyHolds =
      (item.ready && item.ready.memberId === memberId) ||
      item.waiting.some(hold => hold.memberId === memberId);

    if (alreadyHolds) return 409;

    item.waiting.push({
      id: nextHoldId++,
      memberId,
      itemId,
      createdAt: clock.now(),
      status: 'waiting',
      expiresAt: null
    });

    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      const hold = item.ready;
      if (!hold || hold.status !== 'ready' || hold.expiresAt > now) {
        continue;
      }

      hold.status = 'expired';
      serveNext(item, now);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set aside' || !item.ready) return null;
    return item.ready.memberId;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];
    return item.waiting
      .filter(hold => hold.status === 'waiting')
      .map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
