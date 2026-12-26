export function create(clock) {
  const HOLD_MS = 72 * 60 * 60 * 1000;
  const REMINDER_MS = 24 * 60 * 60 * 1000;

  const items = new Map([
    ['saw', { status: 'AVAILABLE', loanedTo: null, reservedHoldId: null }],
    ['drill', { status: 'AVAILABLE', loanedTo: null, reservedHoldId: null }],
  ]);

  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const holds = [];

  let nextHoldNumber = 1;
  let nextSequence = 1;

  function now() {
    return clock.now();
  }

  function compareQueueOrder(a, b) {
    return a.createdAt - b.createdAt || a.sequence - b.sequence;
  }

  function queuedHolds(itemId) {
    return holds
      .filter(hold => hold.itemId === itemId && hold.status === 'QUEUED')
      .sort(compareQueueOrder);
  }

  function hasActiveHold(memberId, itemId) {
    return holds.some(
      hold =>
        hold.itemId === itemId &&
        hold.memberId === memberId &&
        (hold.status === 'QUEUED' || hold.status === 'RESERVED')
    );
  }

  function promoteNext(itemId, atTime) {
    const next = queuedHolds(itemId)[0];

    if (!next) {
      return false;
    }

    next.status = 'RESERVED';
    next.reservedUntil = atTime + HOLD_MS;
    next.reminderSent = false;
    return true;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);

    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.status === 'AVAILABLE') {
      item.status = 'LOANED';
      item.loanedTo = memberId;
      item.reservedHoldId = null;
      return true;
    }

    if (item.status === 'HELD') {
      const reservedHold =
        item.reservedHoldId == null
          ? null
          : holds.find(hold => hold.id === item.reservedHoldId);

      if (
        reservedHold &&
        reservedHold.status === 'RESERVED' &&
        reservedHold.memberId === memberId
      ) {
        reservedHold.status = 'FULFILLED';
        reservedHold.reservedUntil = null;

        item.status = 'LOANED';
        item.loanedTo = memberId;
        item.reservedHoldId = null;
        return true;
      }

      return false;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);

    if (!item || item.status !== 'LOANED') {
      return;
    }

    item.loanedTo = null;

    const next = queuedHolds(itemId)[0];

    if (next) {
      next.status = 'RESERVED';
      next.reservedUntil = now() + HOLD_MS;
      next.reminderSent = false;

      item.status = 'HELD';
      item.reservedHoldId = next.id;
    } else {
      item.status = 'AVAILABLE';
      item.reservedHoldId = null;
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);

    if (!item || !members.has(memberId)) {
      return 404;
    }

    if (item.status !== 'LOANED') {
      return 422;
    }

    if (hasActiveHold(memberId, itemId)) {
      return 409;
    }

    holds.push({
      id: 'hold-' + nextHoldNumber++,
      itemId,
      memberId,
      status: 'QUEUED',
      createdAt: now(),
      reservedUntil: null,
      sequence: nextSequence++,
      reminderSent: false,
    });

    return 201;
  }

  function tick() {
    const currentTime = now();

    for (const [itemId, item] of items.entries()) {
      if (item.status !== 'HELD' || item.reservedHoldId == null) {
        continue;
      }

      const reservedHold = holds.find(hold => hold.id === item.reservedHoldId);

      if (
        !reservedHold ||
        reservedHold.status !== 'RESERVED' ||
        reservedHold.reservedUntil == null ||
        reservedHold.reservedUntil >= currentTime
      ) {
        continue;
      }

      reservedHold.status = 'EXPIRED';
      item.reservedHoldId = null;

      const next = queuedHolds(itemId)[0];

      if (next) {
        next.status = 'RESERVED';
        next.reservedUntil = currentTime + HOLD_MS;
        next.reminderSent = false;

        item.status = 'HELD';
        item.reservedHoldId = next.id;
      } else {
        item.status = 'AVAILABLE';
        item.reservedHoldId = null;
      }
    }

    for (const hold of holds) {
      if (
        hold.status === 'RESERVED' &&
        !hold.reminderSent &&
        hold.reservedUntil != null &&
        currentTime >= hold.reservedUntil - REMINDER_MS &&
        currentTime < hold.reservedUntil
      ) {
        hold.reminderSent = true;
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);

    if (!item) {
      return null;
    }

    if (item.status === 'AVAILABLE') {
      return 'available';
    }

    if (item.status === 'LOANED') {
      return 'lent';
    }

    return 'set aside';
  }

  function heldFor(itemId) {
    const item = items.get(itemId);

    if (!item || item.status !== 'HELD' || item.reservedHoldId == null) {
      return null;
    }

    const reservedHold = holds.find(hold => hold.id === item.reservedHoldId);

    if (!reservedHold || reservedHold.status !== 'RESERVED') {
      return null;
    }

    return reservedHold.memberId;
  }

  function waiting(itemId) {
    return queuedHolds(itemId).map(hold => hold.memberId);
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
