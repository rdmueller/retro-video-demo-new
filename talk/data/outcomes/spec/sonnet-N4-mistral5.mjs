export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextOrder = 0;

  function newItem() {
    return {
      state: 'available',
      borrower: null,
      reservedFor: null,
      expiresAt: null,
      holds: []
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function compareHolds(a, b) {
    if (a.acceptedAt < b.acceptedAt) return -1;
    if (a.acceptedAt > b.acceptedAt) return 1;
    return a.order - b.order;
  }

  function oldestWaiting(item) {
    let oldest = null;
    for (const hold of item.holds) {
      if (hold.status !== 'waiting') continue;
      if (oldest === null || compareHolds(hold, oldest) < 0) {
        oldest = hold;
      }
    }
    return oldest;
  }

  // The displayed deadline is 23:59 on the third calendar day after
  // the set-aside day. This returns the following midnight, exclusively.
  function pickupWindowEnd(start) {
    const date = new Date(start);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 4);
    return date.getTime();
  }

  function passOn(item, start) {
    const next = oldestWaiting(item);
    item.borrower = null;

    if (next === null) {
      item.state = 'available';
      item.reservedFor = null;
      item.expiresAt = null;
      return;
    }

    next.status = 'ready';
    item.state = 'set aside';
    item.reservedFor = next.memberId;
    item.expiresAt = pickupWindowEnd(start);
  }

  function lend(itemId, memberId) {
    if (!members.has(memberId)) return false;

    const item = items.get(itemId);
    if (!item) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      item.reservedFor = null;
      item.expiresAt = null;
      return true;
    }

    if (item.state !== 'set aside' || item.reservedFor !== memberId) {
      return false;
    }

    const hold = item.holds.find(
      h => h.status === 'ready' && h.memberId === memberId
    );

    if (
      !hold ||
      item.expiresAt === null ||
      clock.now() >= item.expiresAt
    ) {
      return false;
    }

    hold.status = 'fulfilled';
    item.state = 'lent';
    item.borrower = memberId;
    item.reservedFor = null;
    item.expiresAt = null;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    item.borrower = null;
    passOn(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    if (item.state === 'available') return 409;
    if (item.borrower === memberId) return 409;

    const alreadyHeld = item.holds.some(
      h => h.memberId === memberId &&
        (h.status === 'waiting' || h.status === 'ready')
    );
    if (alreadyHeld) return 409;

    item.holds.push({
      memberId,
      status: 'waiting',
      acceptedAt: clock.now(),
      order: nextOrder++
    });
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (
        item.state === 'set aside' &&
        item.expiresAt !== null &&
        now >= item.expiresAt
      ) {
        const endedAt = item.expiresAt;
        const ready = item.holds.find(
          h => h.status === 'ready' && h.memberId === item.reservedFor
        );

        if (ready) ready.status = 'expired';

        item.reservedFor = null;
        item.expiresAt = null;
        passOn(item, endedAt);
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    return item && item.state === 'set aside' ? item.reservedFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort(compareHolds)
      .map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
