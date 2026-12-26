const HOLD_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map([
    ['saw', { state: 'available', borrower: null, queue: [], holder: null, until: null }],
    ['drill', { state: 'available', borrower: null, queue: [], holder: null, until: null }],
  ]);
  const notices = [];

  function notify(memberId, text) {
    notices.push({ memberId, text, at: clock.now() });
  }

  function setAside(item, memberId, until) {
    item.state = 'set aside';
    item.holder = memberId;
    item.until = until;
    notify(memberId, 'item set aside for you until ' + new Date(until).toISOString());
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item) return false;
      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
      if (item.state === 'set aside' && item.holder === memberId) {
        item.queue = item.queue.filter((m) => m !== memberId);
        item.state = 'lent';
        item.borrower = memberId;
        item.holder = null;
        item.until = null;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      item.borrower = null;
      if (item.queue.length === 0) {
        item.state = 'available';
        return;
      }
      setAside(item, item.queue[0], clock.now() + HOLD_MS);
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.queue.includes(memberId)) return 409;
      if (item.state !== 'lent') return 409;
      if (item.borrower === memberId) return 409;
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        while (item.state === 'set aside' && item.until <= now) {
          const expiredAt = item.until;
          const released = item.holder;
          item.queue = item.queue.filter((m) => m !== released);
          notify(released, 'hold released, item not picked up');
          if (item.queue.length > 0) {
            setAside(item, item.queue[0], expiredAt + HOLD_MS);
          } else {
            item.state = 'available';
            item.holder = null;
            item.until = null;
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
      return item && item.state === 'set aside' ? item.holder : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.filter((m) => m !== item.holder || item.state !== 'set aside');
    },
  };
}
