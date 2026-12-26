export function create(clock) {
  const PICKUP_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', queue: [], reservedFor: null, pickupDeadline: null }],
    ['drill', { state: 'available', queue: [], reservedFor: null, pickupDeadline: null }]
  ]);

  function reserveNext(item, now) {
    if (item.queue.length === 0) {
      item.state = 'available';
      item.reservedFor = null;
      item.pickupDeadline = null;
      return;
    }

    item.state = 'set aside';
    item.reservedFor = item.queue.shift();
    item.pickupDeadline = now + PICKUP_WINDOW_MS;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }

      if (item.state === 'set aside') {
        if (item.reservedFor !== memberId) return false;
        if (clock.now() >= item.pickupDeadline) return false;

        item.state = 'lent';
        item.reservedFor = null;
        item.pickupDeadline = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      reserveNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return 404;
      if (item.state !== 'lent') return 409;

      if (item.queue.includes(memberId) || item.reservedFor === memberId) {
        return 409;
      }

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (item.state === 'set aside' && now >= item.pickupDeadline) {
          item.reservedFor = null;
          item.pickupDeadline = null;
          reserveNext(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? item.queue.slice() : [];
    }
  };
}
