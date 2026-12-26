export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  function makeItem() {
    return {
      status: 'available',
      borrower: null,
      queue: [],
      pickupDeadline: null,
      expiresAt: null,
    };
  }

  items.set('saw', makeItem());
  items.set('drill', makeItem());

  function now() {
    return clock.now();
  }

  function schedulePickup(item, setAsideTime) {
    const d = new Date(setAsideTime);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const day = d.getUTCDate();

    item.pickupDeadline = Date.UTC(year, month, day + 3, 23, 59, 59, 0);
    item.expiresAt = Date.UTC(year, month, day + 4, 0, 0, 0, 0);
  }

  function processDueFor(item, currentTime) {
    while (
      item.status === 'set aside' &&
      item.queue.length > 0 &&
      item.expiresAt !== null &&
      currentTime >= item.expiresAt
    ) {
      const dueTime = item.expiresAt;
      item.queue.shift();

      if (item.queue.length === 0) {
        item.status = 'available';
        item.borrower = null;
        item.pickupDeadline = null;
        item.expiresAt = null;
      } else {
        schedulePickup(item, dueTime);
      }
    }
  }

  function processAllDue() {
    const currentTime = now();
    for (const item of items.values()) {
      processDueFor(item, currentTime);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      processDueFor(item, now());

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        item.pickupDeadline = null;
        item.expiresAt = null;
        return true;
      }

      if (item.status === 'lent') {
        return false;
      }

      if (item.status === 'set aside' && item.queue[0] === memberId) {
        item.queue.shift();
        item.status = 'lent';
        item.borrower = memberId;
        item.pickupDeadline = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return;
      }

      const currentTime = now();
      processDueFor(item, currentTime);

      if (item.status !== 'lent') {
        return;
      }

      item.borrower = null;

      if (item.queue.length > 0) {
        item.status = 'set aside';
        schedulePickup(item, currentTime);
      } else {
        item.status = 'available';
        item.pickupDeadline = null;
        item.expiresAt = null;
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      processDueFor(item, now());

      if (item.status === 'available') {
        return 409;
      }

      if (item.status === 'lent' && item.borrower === memberId) {
        return 409;
      }

      if (item.queue.includes(memberId)) {
        return 409;
      }

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      processAllDue();
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }
      processDueFor(item, now());
      return item.status;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }
      processDueFor(item, now());
      return item.status === 'set aside' ? (item.queue[0] ?? null) : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }
      processDueFor(item, now());

      if (item.status === 'set aside') {
        return item.queue.slice(1);
      }
      if (item.status === 'lent') {
        return item.queue.slice();
      }
      return [];
    },
  };
}
