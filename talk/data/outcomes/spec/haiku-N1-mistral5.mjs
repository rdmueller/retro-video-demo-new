export function create(clock) {
  const SHELF_DURATION = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  function makeItem() {
    return {
      state: 'available',
      borrower: null,
      holder: null,
      deadline: null,
      queue: []
    };
  }

  items.set('saw', makeItem());
  items.set('drill', makeItem());

  function clearShelf(item) {
    item.holder = null;
    item.deadline = null;
  }

  function shelveOrMakeAvailable(item, since) {
    item.borrower = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      clearShelf(item);
      return;
    }

    item.state = 'set aside';
    item.holder = item.queue[0];
    item.deadline = since + SHELF_DURATION;
  }

  function releaseExpired(item, now) {
    if (item.state !== 'set aside' || now <= item.deadline) {
      return false;
    }

    // The lapsed shelf holder loses their hold entirely (assumption A2).
    item.queue.shift();
    shelveOrMakeAvailable(item, now);
    return true;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        clearShelf(item);
        return true;
      }

      if (item.state !== 'set aside') {
        return false;
      }

      const now = clock.now();

      if (now > item.deadline) {
        releaseExpired(item, now);
        return false;
      }

      if (item.holder !== memberId) {
        return false;
      }

      // Collection is allowed at the exact deadline.
      item.queue.shift();
      item.state = 'lent';
      item.borrower = memberId;
      clearShelf(item);
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') {
        return;
      }

      const now = clock.now();
      shelveOrMakeAvailable(item, now);
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return 404;
      }

      if (item.queue.includes(memberId)) {
        return 409;
      }

      // Holds are accepted only for items currently on loan.
      if (item.state !== 'lent') {
        return 409;
      }

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        releaseExpired(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.holder : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      return item.state === 'set aside'
        ? item.queue.slice(1)
        : item.queue.slice();
    }
  };
}
