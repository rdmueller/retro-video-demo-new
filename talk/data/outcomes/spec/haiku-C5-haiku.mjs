const SET_ASIDE_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  // queue: holds in order. While an item is set aside, queue[0] is the set-aside member.
  // While an item is lent, queue holds the members waiting for it.
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, { state: 'available', borrower: null, queue: [], setAsideUntil: null });
  }

  // Decides what an item without a borrower becomes after a period starts at `from`.
  function offer(item, from) {
    if (item.queue.length === 0) {
      item.state = 'available';
      item.setAsideUntil = null;
    } else {
      item.state = 'set aside';
      item.setAsideUntil = from + SET_ASIDE_MS;
    }
  }

  // Applies every set-aside period that has ended, in order.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'set aside' && now >= item.setAsideUntil) {
        const lapsedAt = item.setAsideUntil;
        item.queue.shift();
        offer(item, lapsedAt);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set aside' && item.queue[0] === memberId) {
        item.queue.shift();
        item.state = 'lent';
        item.borrower = memberId;
        item.setAsideUntil = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      item.borrower = null;
      offer(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      if (!MEMBERS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.borrower === memberId || item.queue.includes(memberId)) return 409;
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.queue[0] : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      const held = item.state === 'set aside' ? item.queue[0] : null;
      return item.queue.filter((m) => m !== held);
    },
  };
}
