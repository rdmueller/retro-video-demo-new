export function create(clock) {
  const DAY = 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function newItem() {
    return {
      state: 'available',
      borrower: null,
      readyFor: null,
      expiresAt: null,
      queue: []
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function startOfDay(timestamp) {
    return Math.floor(timestamp / DAY) * DAY;
  }

  function readyNext(item, at) {
    item.borrower = null;
    item.readyFor = null;
    item.expiresAt = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    item.readyFor = item.queue.shift();
    item.state = 'set aside';
    // Pickup ends at 23:59 on the third following calendar day;
    // the hold expires at the beginning of the next day.
    item.expiresAt = startOfDay(at) + 4 * DAY;
  }

  function expireDue(item, now) {
    while (item.state === 'set aside' && now >= item.expiresAt) {
      const expiredAt = item.expiresAt;
      readyNext(item, expiredAt);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        item.readyFor = null;
        item.expiresAt = null;
        return true;
      }

      if (item.state === 'set aside' && item.readyFor === memberId) {
        item.state = 'lent';
        item.borrower = memberId;
        item.readyFor = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      readyNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.state === 'lent' && item.borrower === memberId) return 409;
      if (item.readyFor === memberId || item.queue.includes(memberId)) return 409;

      item.queue.push(memberId);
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
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.readyFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? item.queue.slice() : [];
    }
  };
}
