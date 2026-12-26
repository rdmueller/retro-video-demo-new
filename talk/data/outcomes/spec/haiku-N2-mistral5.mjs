const SET_ASIDE_DURATION = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', borrower: null, queue: [] }],
    ['drill', { state: 'available', borrower: null, queue: [] }]
  ]);

  function setAsideHead(item, startTime) {
    const hold = item.queue[0];
    hold.status = 'SET_ASIDE';
    hold.expiresAt = startTime + SET_ASIDE_DURATION;
    item.state = 'set aside';
    item.borrower = null;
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

      if (item.state !== 'set aside' || item.queue.length === 0) {
        return false;
      }

      if (item.queue[0].memberId !== memberId) return false;

      item.queue.shift();
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      item.borrower = null;
      if (item.queue.length === 0) {
        item.state = 'available';
      } else {
        setAsideHead(item, clock.now());
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state !== 'lent') return 409;

      if (item.queue.some(hold => hold.memberId === memberId)) {
        return 409;
      }

      item.queue.push({
        memberId,
        status: 'WAITING',
        expiresAt: null
      });
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        while (
          item.state === 'set aside' &&
          item.queue.length > 0 &&
          item.queue[0].expiresAt <= now
        ) {
          const expiredAt = item.queue[0].expiresAt;
          item.queue.shift();

          if (item.queue.length === 0) {
            item.state = 'available';
            item.borrower = null;
          } else {
            setAsideHead(item, expiredAt);
          }
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside' || item.queue.length === 0) {
        return null;
      }
      return item.queue[0].memberId;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      return item.queue
        .filter(hold => hold.status === 'WAITING')
        .map(hold => hold.memberId);
    }
  };
}
