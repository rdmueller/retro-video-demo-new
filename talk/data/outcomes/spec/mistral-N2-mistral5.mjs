export function create(clock) {
  const COLLECTION_WINDOW = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', queue: [], reservedFor: null, windowEndsAt: null }],
    ['drill', { state: 'available', queue: [], reservedFor: null, windowEndsAt: null }]
  ]);

  function reserveNext(item, startedAt) {
    item.reservedFor = null;
    item.windowEndsAt = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    item.reservedFor = item.queue.shift();
    item.windowEndsAt = startedAt + COLLECTION_WINDOW;
    item.state = 'set aside';
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }

      if (item.state !== 'set aside' || item.reservedFor !== memberId) {
        return false;
      }

      if (clock.now() >= item.windowEndsAt) return false;

      item.state = 'lent';
      item.reservedFor = null;
      item.windowEndsAt = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      reserveNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return 409;
      if (item.state !== 'lent') return 409;
      if (item.reservedFor === memberId || item.queue.includes(memberId)) return 409;

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (item.state === 'set aside' && now >= item.windowEndsAt) {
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
      return item ? [...item.queue] : [];
    }
  };
}
