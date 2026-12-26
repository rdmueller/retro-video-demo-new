export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      queue: [],
      pickupDeadline: null
    });
  }

  function deadlineAfter(now) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + 3);
    date.setUTCHours(23, 59, 59, 0);
    return date.getTime();
  }

  function setAside(item, now) {
    item.state = 'set aside';
    item.borrower = null;
    item.pickupDeadline = deadlineAfter(now);
  }

  function passOn(item, now) {
    item.borrower = null;
    item.pickupDeadline = null;

    if (item.queue.length === 0) {
      item.state = 'available';
    } else {
      setAside(item, now);
    }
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

      if (item.state !== 'set aside' || item.queue[0] !== memberId) {
        return false;
      }

      item.queue.shift();
      item.state = 'lent';
      item.borrower = memberId;
      item.pickupDeadline = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      item.borrower = null;
      item.pickupDeadline = null;

      if (item.queue.length === 0) {
        item.state = 'available';
      } else {
        setAside(item, clock.now());
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.state === 'lent' && item.borrower === memberId) return 409;
      if (item.queue.includes(memberId)) return 409;

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (
          item.state === 'set aside' &&
          now > item.pickupDeadline
        ) {
          item.queue.shift();
          passOn(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside') return null;
      return item.queue[0] ?? null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      const firstWaiting = item.state === 'set aside' ? 1 : 0;
      return item.queue.slice(firstWaiting);
    }
  };
}
