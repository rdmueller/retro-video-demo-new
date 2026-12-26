const HOUR_MS = 60 * 60 * 1000;
const HOLD_MS = 72 * HOUR_MS;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, {
      status: 'available',
      borrower: null,
      holds: []
    });
  }

  let nextHoldId = 1;

  function isMember(memberId) {
    return typeof memberId === 'string' && MEMBERS.has(memberId);
  }

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'ready') || null;
  }

  function waitingHold(item) {
    return item.holds.find(hold => hold.status === 'waiting') || null;
  }

  function hasActiveHold(item, memberId) {
    return item.holds.some(
      hold =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
    );
  }

  function makeAvailable(item) {
    item.status = 'available';
    item.borrower = null;
  }

  function setAsideFor(item, hold, now) {
    hold.status = 'ready';
    hold.expiresAt = now + HOLD_MS;
    item.status = 'set aside';
    item.borrower = null;
  }

  function advanceToNext(item, now) {
    const next = waitingHold(item);
    if (next) {
      setAsideFor(item, next, now);
    } else {
      makeAvailable(item);
    }
  }

  function expireDue(now) {
    for (const item of items.values()) {
      if (item.status !== 'set aside') continue;

      const hold = readyHold(item);
      if (!hold) {
        advanceToNext(item, now);
        continue;
      }

      if (hold.expiresAt <= now) {
        hold.status = 'expired';
        advanceToNext(item, now);
      }
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !isMember(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.status === 'lent') {
      return false;
    }

    if (item.status === 'set aside') {
      const hold = readyHold(item);
      if (!hold) return false;

      const now = clock.now();

      if (hold.memberId !== memberId) return false;
      if (hold.expiresAt <= now) return false;

      hold.status = 'fulfilled';
      item.status = 'lent';
      item.borrower = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.borrower = null;
    const now = clock.now();
    const next = waitingHold(item);

    if (next) {
      setAsideFor(item, next, now);
    } else {
      makeAvailable(item);
    }
  }

  function placeHold(memberId, itemId) {
    if (!isMember(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    if (item.status === 'available') return 409;

    if (item.status === 'lent' && item.borrower === memberId) {
      return 409;
    }

    if (hasActiveHold(item, memberId)) {
      return 409;
    }

    item.holds.push({
      id: nextHoldId++,
      memberId,
      status: 'waiting',
      createdAt: clock.now(),
      expiresAt: null
    });

    return 201;
  }

  function tick() {
    expireDue(clock.now());
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.status : undefined;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'set aside') return null;

    const hold = readyHold(item);
    return hold ? hold.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return item.holds
      .filter(hold => hold.status === 'waiting')
      .map(hold => hold.memberId);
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
