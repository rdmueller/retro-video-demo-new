export function create(clock) {
  const PICKUP_WINDOW = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let sequence = 0;

  function makeItem() {
    return {
      state: 'available',
      borrower: null,
      reservedFor: null,
      pickupDeadline: null,
      holds: []
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);

  function compareHolds(a, b) {
    if (a.placedAt !== b.placedAt) {
      return a.placedAt - b.placedAt;
    }
    return a.sequence - b.sequence;
  }

  function nextQueued(item) {
    let next = null;
    for (const hold of item.holds) {
      if (hold.state === 'QUEUED' &&
          (next === null || compareHolds(hold, next) < 0)) {
        next = hold;
      }
    }
    return next;
  }

  function promote(item, windowStart) {
    const next = nextQueued(item);

    item.reservedFor = null;
    item.pickupDeadline = null;

    if (next === null) {
      item.state = 'available';
      return;
    }

    next.state = 'READY';
    item.state = 'set aside';
    item.reservedFor = next.memberId;
    item.pickupDeadline = windowStart + PICKUP_WINDOW;
  }

  function processExpiry(item, now) {
    while (item.state === 'set aside' && item.pickupDeadline <= now) {
      const expiryTime = item.pickupDeadline;

      for (const hold of item.holds) {
        if (hold.state === 'READY') {
          hold.state = 'EXPIRED';
        }
      }

      promote(item, expiryTime);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item) return false;

      const now = clock.now();
      processExpiry(item, now);

      if (!members.has(memberId) || item.state === 'lent') {
        return false;
      }

      if (item.state === 'set aside') {
        if (item.reservedFor !== memberId) {
          return false;
        }

        for (const hold of item.holds) {
          if (hold.state === 'READY' && hold.memberId === memberId) {
            hold.state = 'FULFILLED';
            break;
          }
        }
      }

      item.state = 'lent';
      item.borrower = memberId;
      item.reservedFor = null;
      item.pickupDeadline = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;

      const now = clock.now();
      processExpiry(item, now);

      if (item.state !== 'lent') return;

      item.borrower = null;
      item.state = 'available';
      promote(item, now);
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;

      const now = clock.now();
      processExpiry(item, now);

      if (!members.has(memberId)) return 404;
      if (item.state === 'available') return 409;

      if (item.state === 'lent' && item.borrower === memberId) {
        return 409;
      }

      const duplicate = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.state === 'QUEUED' || hold.state === 'READY')
      );
      if (duplicate) return 409;

      item.holds.push({
        memberId,
        state: 'QUEUED',
        placedAt: now,
        sequence: ++sequence
      });

      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        processExpiry(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      processExpiry(item, clock.now());
      return item.state;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      processExpiry(item, clock.now());
      return item.state === 'set aside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      processExpiry(item, clock.now());

      return item.holds
        .filter(hold => hold.state === 'QUEUED')
        .sort(compareHolds)
        .map(hold => hold.memberId);
    }
  };
}
