export function create(clock) {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      status: 'available',
      loanedTo: null,
      reservedForHoldId: null,
      reservedUntil: null,
      holds: []
    });
  }

  let nextHoldId = 1;
  let nextOrder = 1;

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort((a, b) => a.placedAt - b.placedAt || a.order - b.order);
  }

  function clearReservation(item) {
    item.reservedForHoldId = null;
    item.reservedUntil = null;
  }

  function handOff(item, now) {
    const next = waitingHolds(item)[0];

    item.loanedTo = null;
    clearReservation(item);

    if (!next) {
      item.status = 'available';
      return;
    }

    next.status = 'active';
    next.activatedAt = now;
    next.expiresAt = now + THREE_DAYS;

    item.status = 'reserved';
    item.reservedForHoldId = next.id;
    item.reservedUntil = next.expiresAt;
  }

  function expireDue(item, now) {
    if (
      item.status !== 'reserved' ||
      item.reservedUntil === null ||
      now < item.reservedUntil
    ) {
      return;
    }

    const active = item.holds.find(
      hold => hold.id === item.reservedForHoldId && hold.status === 'active'
    );

    if (active) {
      active.status = 'expired';
    }

    handOff(item, now);
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      const now = clock.now();
      expireDue(item, now);

      if (item.status === 'available') {
        item.status = 'on_loan';
        item.loanedTo = memberId;
        clearReservation(item);
        return true;
      }

      if (item.status !== 'reserved') {
        return false;
      }

      const hold = item.holds.find(
        candidate =>
          candidate.id === item.reservedForHoldId &&
          candidate.status === 'active'
      );

      if (!hold || hold.memberId !== memberId) {
        return false;
      }

      if (hold.expiresAt === null || now >= hold.expiresAt) {
        expireDue(item, now);
        return false;
      }

      hold.status = 'fulfilled';
      item.status = 'on_loan';
      item.loanedTo = memberId;
      clearReservation(item);
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return false;
      }

      const now = clock.now();
      expireDue(item, now);

      if (item.status !== 'on_loan') {
        return false;
      }

      handOff(item, now);
      return true;
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) {
        return 403;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      const now = clock.now();
      expireDue(item, now);

      const alreadyHolding = item.holds.some(
        hold =>
          hold.memberId === memberId &&
          (hold.status === 'waiting' || hold.status === 'active')
      );

      if (alreadyHolding) {
        return 409;
      }

      if (item.status !== 'on_loan' && item.status !== 'reserved') {
        return 409;
      }

      item.holds.push({
        id: nextHoldId++,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: now,
        order: nextOrder++,
        activatedAt: null,
        expiresAt: null
      });

      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        expireDue(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }

      expireDue(item, clock.now());

      if (item.status === 'on_loan') {
        return 'lent';
      }
      if (item.status === 'reserved') {
        return 'set aside';
      }
      return 'available';
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }

      expireDue(item, clock.now());

      if (item.status !== 'reserved') {
        return null;
      }

      const hold = item.holds.find(
        candidate =>
          candidate.id === item.reservedForHoldId &&
          candidate.status === 'active'
      );

      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      expireDue(item, clock.now());
      return waitingHolds(item).map(hold => hold.memberId);
    }
  };
}
