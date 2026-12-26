export function create(clock) {
  const SET_ASIDE_MS = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function newItem() {
    return {
      state: 'available',
      borrower: null,
      queue: [],
      setAsideFor: null,
      setAsideUntil: null
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function offerNext(item, at) {
    item.borrower = null;
    item.setAsideFor = null;
    item.setAsideUntil = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    item.state = 'set aside';
    item.setAsideFor = item.queue.shift();
    item.setAsideUntil = at + SET_ASIDE_MS;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state !== 'set aside' || item.setAsideFor !== memberId) {
        return false;
      }

      item.state = 'lent';
      item.borrower = memberId;
      item.setAsideFor = null;
      item.setAsideUntil = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      offerNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;

      if (item.setAsideFor === memberId || item.queue.includes(memberId)) {
        return 409;
      }

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        while (
          item.state === 'set aside' &&
          now >= item.setAsideUntil
        ) {
          const endedAt = item.setAsideUntil;
          offerNext(item, endedAt);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item ? item.setAsideFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? item.queue.slice() : [];
    }
  };
}
