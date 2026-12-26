export function create(clock) {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      id: itemId,
      status: 'Available',
      holds: [],
      reservedFor: null,
      reservedUntil: null,
      loan: null
    });
  }

  let nextHoldId = 1;

  function queuedHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'Queued')
      .sort((a, b) => a.position - b.position);
  }

  function makeAvailable(item) {
    item.status = 'Available';
    item.reservedFor = null;
    item.reservedUntil = null;
    item.loan = null;
  }

  function setAside(item, hold, now) {
    hold.status = 'Reserved';
    item.status = 'SetAside';
    item.reservedFor = hold.memberId;
    item.reservedUntil = now + THREE_DAYS;
    item.loan = null;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === 'Available') {
        item.status = 'LentOut';
        item.reservedFor = null;
        item.reservedUntil = null;
        item.loan = { itemId, memberId };
        return true;
      }

      if (item.status !== 'SetAside' || item.reservedFor !== memberId) {
        return false;
      }

      const hold = item.holds.find(candidate =>
        candidate.status === 'Reserved' && candidate.memberId === memberId
      );

      if (!hold || clock.now() >= item.reservedUntil) return false;

      hold.status = 'Fulfilled';
      item.status = 'LentOut';
      item.reservedFor = null;
      item.reservedUntil = null;
      item.loan = { itemId, memberId };
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'LentOut') return;

      item.loan = null;
      const next = queuedHolds(item)[0];

      if (next) {
        setAside(item, next, clock.now());
      } else {
        makeAvailable(item);
      }
    },

    placeHold(memberId, itemId) {
      if (typeof itemId !== 'string' || itemId.length === 0) return 400;

      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 403;
      if (item.status !== 'LentOut') return 409;

      const duplicate = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'Queued' || hold.status === 'Reserved')
      );
      if (duplicate) return 409;

      const position = item.holds.reduce(
        (maximum, hold) => Math.max(maximum, hold.position),
        0
      ) + 1;

      item.holds.push({
        id: `hold-${nextHoldId++}`,
        itemId,
        memberId,
        position,
        status: 'Queued'
      });

      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (item.status !== 'SetAside' || now < item.reservedUntil) continue;

        const hold = item.holds.find(candidate =>
          candidate.status === 'Reserved' &&
          candidate.memberId === item.reservedFor
        );
        if (!hold) continue;

        hold.status = 'Expired';
        const next = queuedHolds(item)[0];

        if (next) {
          setAside(item, next, now);
        } else {
          makeAvailable(item);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      switch (item.status) {
        case 'Available': return 'available';
        case 'LentOut': return 'lent';
        case 'SetAside': return 'set aside';
        default: return null;
      }
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.status === 'SetAside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? queuedHolds(item).map(hold => hold.memberId) : [];
    }
  };
}
