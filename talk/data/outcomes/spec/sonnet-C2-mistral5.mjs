export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function newItem() {
    return {
      state: 'available',
      borrower: null,
      ready: null,
      waiting: []
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  // The returned instant is exclusive: midnight after the pickup deadline day.
  function deadlineFor(time) {
    const date = new Date(time);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 4);
    return date.getTime();
  }

  function assignNext(item, time) {
    item.borrower = null;
    item.ready = null;

    const next = item.waiting.shift();
    if (next) {
      item.state = 'set aside';
      item.ready = {
        memberId: next.memberId,
        createdAt: next.createdAt,
        deadline: deadlineFor(time)
      };
    } else {
      item.state = 'available';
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

      if (
        item.state === 'set aside' &&
        item.ready !== null &&
        item.ready.memberId === memberId
      ) {
        item.state = 'lent';
        item.borrower = memberId;
        item.ready = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      assignNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.borrower === memberId) return 409;

      const duplicate =
        (item.ready !== null && item.ready.memberId === memberId) ||
        item.waiting.some(hold => hold.memberId === memberId);

      if (duplicate) return 409;

      item.waiting.push({
        memberId,
        createdAt: clock.now()
      });
      return 201;
    },

    tick() {
      const time = clock.now();

      for (const item of items.values()) {
        if (
          item.state === 'set aside' &&
          item.ready !== null &&
          time >= item.ready.deadline
        ) {
          assignNext(item, time);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' && item.ready !== null
        ? item.ready.memberId
        : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item
        ? item.waiting.map(hold => hold.memberId)
        : [];
    }
  };
}
