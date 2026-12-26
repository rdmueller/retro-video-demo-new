const HOLD_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

// state: 'available' | 'lent' | 'set aside'
// queue: member ids in placement order. While an item is set aside, queue[0] is the shelf holder.
// While lent, queue holds only the members still waiting.
function newItem() {
  return { state: 'available', borrower: null, queue: [], deadline: null };
}

export function create(clock) {
  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()],
  ]);

  // Shelves the item for the queue head with a deadline of now + 72 h, or makes it available if the queue is empty.
  function shelveOrAvailable(item, now) {
    item.borrower = null;
    if (item.queue.length === 0) {
      item.state = 'available';
      item.deadline = null;
    } else {
      item.state = 'set aside';
      item.deadline = now + HOLD_MS;
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set aside') {
        // Only the shelf holder, and only at or before the deadline.
        // An expired shelf is released by tick(), so nothing changes here.
        if (item.queue[0] !== memberId || clock.now() > item.deadline) return false;
        item.queue.shift();
        item.state = 'lent';
        item.borrower = memberId;
        item.deadline = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      shelveOrAvailable(item, clock.now());
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 403;
      if (item.state === 'available') return 409; // ITEM_AVAILABLE
      if (item.queue.includes(memberId)) return 409; // DUPLICATE_HOLD
      item.queue.push(memberId);
      return 201;
    },

    // Called periodically (at least every 15 minutes, REQ-13).
    // A lapsed shelf holder loses the hold (A2), and the item passes to the next member with a new 72 h deadline.
    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (item.state === 'set aside' && now > item.deadline) {
          item.queue.shift();
          shelveOrAvailable(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.queue[0] : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.slice(item.state === 'set aside' ? 1 : 0);
    },
  };
}
