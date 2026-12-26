const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();
  let nextHoldSeq = 1;

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      itemId,
      state: 'available',
      loanedTo: null,
      reservedFor: null,
      pickupDeadline: null,
      holds: []
    });
  }

  function queuedHolds(item) {
    return item.holds
      .filter(hold => hold.state === 'QUEUED')
      .sort((a, b) => (a.placedAt - b.placedAt) || (a.seq - b.seq));
  }

  function nextQueuedHold(item) {
    const queued = queuedHolds(item);
    return queued.length > 0 ? queued[0] : null;
  }

  function processExpiry(item, now) {
    while (
      item.state === 'set aside' &&
      item.pickupDeadline !== null &&
      item.pickupDeadline <= now
    ) {
      const expiryTime = item.pickupDeadline;

      for (const hold of item.holds) {
        if (hold.state === 'READY') {
          hold.state = 'EXPIRED';
        }
      }

      item.reservedFor = null;
      item.pickupDeadline = null;

      const next = nextQueuedHold(item);
      if (next) {
        next.state = 'READY';
        item.state = 'set aside';
        item.reservedFor = next.memberId;
        item.pickupDeadline = expiryTime + PICKUP_WINDOW_MS;
      } else {
        item.state = 'available';
      }
    }
  }

  function activeHoldFor(item, memberId) {
    return item.holds.some(
      hold =>
        hold.memberId === memberId &&
        (hold.state === 'QUEUED' || hold.state === 'READY')
    );
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) {
        return false;
      }

      const now = clock.now();
      processExpiry(item, now);

      if (item.state === 'available') {
        item.state = 'lent';
        item.loanedTo = memberId;
        item.reservedFor = null;
        item.pickupDeadline = null;
        return true;
      }

      if (item.state === 'set aside' && item.reservedFor === memberId) {
        for (const hold of item.holds) {
          if (hold.state === 'READY' && hold.memberId === memberId) {
            hold.state = 'FULFILLED';
          }
        }

        item.state = 'lent';
        item.loanedTo = memberId;
        item.reservedFor = null;
        item.pickupDeadline = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return false;
      }

      const now = clock.now();
      processExpiry(item, now);

      if (item.state !== 'lent') {
        return false;
      }

      item.loanedTo = null;

      const next = nextQueuedHold(item);
      if (next) {
        next.state = 'READY';
        item.state = 'set aside';
        item.reservedFor = next.memberId;
        item.pickupDeadline = now + PICKUP_WINDOW_MS;
      } else {
        item.state = 'available';
        item.reservedFor = null;
        item.pickupDeadline = null;
      }

      return true;
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) {
        return 404;
      }
      if (!MEMBERS.has(memberId)) {
        return 401;
      }

      const now = clock.now();
      processExpiry(item, now);

      if (item.state === 'available') {
        return 409;
      }

      if (item.state === 'lent' && item.loanedTo === memberId) {
        return 409;
      }

      if (activeHoldFor(item, memberId)) {
        return 409;
      }

      if (item.state !== 'lent' && item.state !== 'set aside') {
        return 409;
      }

      item.holds.push({
        id: `h_${nextHoldSeq}`,
        seq: nextHoldSeq++,
        itemId,
        memberId,
        state: 'QUEUED',
        placedAt: now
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
      if (!item) {
        return null;
      }

      processExpiry(item, clock.now());
      return item.state;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }

      processExpiry(item, clock.now());
      return item.state === 'set aside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      processExpiry(item, clock.now());
      return queuedHolds(item).map(hold => hold.memberId);
    }
  };
}
