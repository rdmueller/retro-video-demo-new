const RESERVATION_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const id of ['saw', 'drill']) {
    items.set(id, {
      id,
      state: 'available',
      borrowerId: null,
      reservedForMemberId: null,
      reservedUntil: null,
      holds: []
    });
  }

  let nextHoldSequence = 1;

  function queuedHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'queued')
      .sort((a, b) =>
        a.createdAt - b.createdAt || a.sequence - b.sequence
      );
  }

  function promoteNext(item, now) {
    item.borrowerId = null;
    item.reservedForMemberId = null;
    item.reservedUntil = null;

    const next = queuedHolds(item)[0];
    if (!next) {
      item.state = 'available';
      return;
    }

    next.status = 'reserved';
    next.reservedUntil = now + RESERVATION_MS;

    item.state = 'reserved';
    item.reservedForMemberId = next.memberId;
    item.reservedUntil = next.reservedUntil;
  }

  function enforceExpiries(now) {
    for (const item of items.values()) {
      if (
        item.state !== 'reserved' ||
        item.reservedUntil === null ||
        now < item.reservedUntil
      ) {
        continue;
      }

      const hold = item.holds.find(candidate =>
        candidate.status === 'reserved' &&
        candidate.memberId === item.reservedForMemberId
      );

      if (hold) {
        hold.status = 'expired';
      }

      promoteNext(item, now);
    }
  }

  return {
    lend(itemId, memberId) {
      const now = clock.now();
      enforceExpiries(now);

      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrowerId = memberId;
        return true;
      }

      if (
        item.state === 'reserved' &&
        item.reservedForMemberId === memberId
      ) {
        const hold = item.holds.find(candidate =>
          candidate.status === 'reserved' &&
          candidate.memberId === memberId
        );

        if (!hold) {
          return false;
        }

        hold.status = 'fulfilled';
        item.state = 'lent';
        item.borrowerId = memberId;
        item.reservedForMemberId = null;
        item.reservedUntil = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const now = clock.now();
      enforceExpiries(now);

      const item = items.get(itemId);
      if (!item || item.state !== 'lent') {
        return false;
      }

      promoteNext(item, now);
      return true;
    },

    placeHold(memberId, itemId) {
      const now = clock.now();
      enforceExpiries(now);

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }
      if (!members.has(memberId)) {
        return 403;
      }
      if (item.state !== 'lent') {
        return 409;
      }

      const hasActiveHold = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'queued' || hold.status === 'reserved')
      );

      if (hasActiveHold) {
        return 409;
      }

      const sequence = nextHoldSequence++;
      item.holds.push({
        id: `hold-${sequence}`,
        toolId: itemId,
        memberId,
        createdAt: now,
        status: 'queued',
        reservedUntil: null,
        sequence
      });

      return 201;
    },

    tick() {
      enforceExpiries(clock.now());
    },

    status(itemId) {
      enforceExpiries(clock.now());

      const item = items.get(itemId);
      if (!item) {
        return null;
      }

      return item.state === 'reserved' ? 'set aside' : item.state;
    },

    heldFor(itemId) {
      enforceExpiries(clock.now());

      const item = items.get(itemId);
      if (!item || item.state !== 'reserved') {
        return null;
      }

      return item.reservedForMemberId;
    },

    waiting(itemId) {
      enforceExpiries(clock.now());

      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      return queuedHolds(item).map(hold => hold.memberId);
    }
  };
}
