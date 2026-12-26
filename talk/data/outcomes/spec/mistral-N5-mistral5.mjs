export function create(clock) {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'available',
      lentTo: null,
      queue: [],
      reservedFor: null,
      expiresAt: null
    });
  }

  function reserveNext(item, now) {
    item.lentTo = null;
    item.reservedFor = null;
    item.expiresAt = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    item.state = 'set aside';
    item.reservedFor = item.queue.shift();
    item.expiresAt = now + THREE_DAYS;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.lentTo = memberId;
        return true;
      }

      if (item.state === 'set aside' && item.reservedFor === memberId) {
        item.state = 'lent';
        item.lentTo = memberId;
        item.reservedFor = null;
        item.expiresAt = null;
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

      if (item.queue.includes(memberId) || item.reservedFor === memberId) {
        return 409;
      }

      if (item.state !== 'lent') return 409;

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (item.state === 'set aside' && now >= item.expiresAt) {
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
