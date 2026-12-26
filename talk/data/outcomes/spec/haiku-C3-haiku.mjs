const WINDOW_MS = 72 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

// Item states: 'available' | 'lent' | 'set aside'.
// queue: active holds in order (BR-01). When the item is set aside, queue[0] is SET_ASIDE
// and the rest are QUEUED. Terminal holds (FULFILLED, EXPIRED, CANCELLED) are removed.
// Note: the required interface has no cancel method, so BR-10 / SUC-3 are not exposed here.

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, { state: 'available', queue: [] });
  }

  const isMember = (memberId) => typeof memberId === 'string' && MEMBER_IDS.includes(memberId);

  // Puts the item aside for the given hold, starting a pickup window at 'at' (UTC ms).
  function setAside(item, hold, at) {
    hold.status = 'SET_ASIDE';
    hold.setAsideAt = at;
    hold.pickupDeadline = at + WINDOW_MS;
    item.state = 'set aside';
  }

  // Called when the item has no set-aside hold: set it aside for the queue head, or free it.
  function offerNext(item, at) {
    if (item.queue.length > 0) {
      setAside(item, item.queue[0], at);
    } else {
      item.state = 'available';
    }
  }

  // Applies everything that has become due (BR-07). Idempotent for the same clock time.
  function sync() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'set aside' && now >= item.queue[0].pickupDeadline) {
        const expiredAt = item.queue[0].pickupDeadline;
        item.queue.shift(); // EXPIRED
        offerNext(item, expiredAt); // next window starts at the lapsed deadline
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sync();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }

      if (item.state === 'set aside') {
        // BR-06: only the set-aside member may check out, and only before the deadline.
        // sync() has already expired any lapsed window.
        if (item.queue[0].memberId !== memberId) return false;
        item.queue.shift(); // FULFILLED, removed from queue (BR-08)
        item.state = 'lent';
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      offerNext(item, clock.now()); // BR-05
    },

    placeHold(memberId, itemId) {
      sync();
      if (!isMember(memberId)) return 401; // BR-09
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 422; // BR-04
      if (item.queue.some((hold) => hold.memberId === memberId)) return 409; // BR-03

      item.queue.push({
        memberId,
        status: 'QUEUED',
        setAsideAt: null,
        pickupDeadline: null,
      }); // BR-02
      return 201;
    },

    tick() {
      sync();
    },

    status(itemId) {
      sync();
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside') return null;
      return item.queue[0].memberId;
    },

    waiting(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue
        .filter((hold) => hold.status === 'QUEUED')
        .map((hold) => hold.memberId);
    },
  };
}
