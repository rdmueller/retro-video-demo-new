const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];
const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, {
      state: 'available', // 'available' | 'lent' | 'reserved'
      holder: null,       // member who has it lent out
      queue: [],          // FIFO; while reserved, queue[0] is the reserved member
      reservedFor: null,
      windowEnd: null,
    });
  }

  const isMember = (memberId) => MEMBER_IDS.includes(memberId);

  // R3 / R6: reserve for the first queued member with a window starting at `start`,
  // or mark the item available when nobody waits.
  function reserveFirst(item, start) {
    if (item.queue.length > 0) {
      item.state = 'reserved';
      item.reservedFor = item.queue[0];
      item.windowEnd = start + WINDOW_MS;
    } else {
      item.state = 'available';
      item.reservedFor = null;
      item.windowEnd = null;
    }
  }

  // UC-4: release every reservation whose window has elapsed, passing it on in order.
  // The expired member forfeits their place. Notifications are delivered by the
  // surrounding web layer and are not part of this module's interface.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'reserved' && item.windowEnd <= now) {
        const start = item.windowEnd;
        item.queue.shift();
        reserveFirst(item, start);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.holder = memberId;
        return true;
      }

      // R4 / R5: a reserved item goes only to its reserved member, within the window
      if (item.state === 'reserved' && item.reservedFor === memberId) {
        const index = item.queue.indexOf(memberId);
        if (index !== -1) item.queue.splice(index, 1);
        item.state = 'lent';
        item.holder = memberId;
        item.reservedFor = null;
        item.windowEnd = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      item.holder = null;
      reserveFirst(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return 404;

      // R2: only lent-out items accept holds; no duplicates; the borrower cannot hold their own item
      if (item.state !== 'lent') return 409;
      if (item.queue.includes(memberId) || item.holder === memberId) return 409;

      // R1
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return null;
      if (item.state === 'reserved') return 'set aside';
      if (item.state === 'lent') return 'lent';
      return 'available';
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'reserved') return null;
      return item.reservedFor;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      return item.state === 'reserved' ? item.queue.slice(1) : [...item.queue];
    },
  };
}
