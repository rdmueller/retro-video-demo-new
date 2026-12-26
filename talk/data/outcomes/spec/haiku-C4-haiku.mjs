const HOLD_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { loan: null, queue: [], setAside: null }],
    ['drill', { loan: null, queue: [], setAside: null }],
  ]);

  // Apply every set-aside expiry that has come due. Each expiry removes the
  // head of the queue and passes the item on, 72 hours after the expiry (BR-06, BR-05).
  function settle(item) {
    while (item.setAside && clock.now() >= item.setAside.until) {
      const expiredAt = item.setAside.until;
      item.queue.shift();
      item.setAside = null;
      if (item.queue.length > 0) {
        item.setAside = { member: item.queue[0], until: expiredAt + HOLD_MS };
      }
    }
  }

  function sync() {
    for (const item of items.values()) settle(item);
  }

  function setAsideForHead(item, from) {
    item.setAside = { member: item.queue[0], until: from + HOLD_MS };
  }

  return {
    lend(itemId, memberId) {
      sync();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.setAside) {
        if (item.setAside.member !== memberId) return false;
        // Collection closes the hold (BR-07).
        item.queue.shift();
        item.setAside = null;
        item.loan = memberId;
        return true;
      }

      if (item.loan !== null) return false;
      item.loan = memberId;
      return true;
    },

    giveBack(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item || item.loan === null) return;
      item.loan = null;
      if (item.queue.length > 0) {
        setAsideForHead(item, clock.now());
      }
    },

    placeHold(memberId, itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 403;
      if (item.loan === null) return 409;
      if (item.queue.includes(memberId)) return 409;
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      sync();
    },

    status(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return null;
      if (item.setAside) return 'set aside';
      return item.loan !== null ? 'lent' : 'available';
    },

    heldFor(itemId) {
      sync();
      const item = items.get(itemId);
      return item && item.setAside ? item.setAside.member : null;
    },

    waiting(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return [];
      return item.setAside ? item.queue.slice(1) : item.queue.slice();
    },
  };
}
