const SET_ASIDE_MS = 72 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // Per item: state is 'available' | 'lent' | 'set aside'.
  // queue holds the active holds in order. When the state is 'set aside',
  // queue[0] is the head and is the member the item is set aside for.
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { id, state: 'available', queue: [], deadline: null });
  }

  // Internal notification log (there is no notifier in the interface).
  const notifications = [];

  function notify(itemId, memberId, at) {
    notifications.push({ itemId, memberId, at });
  }

  function setAside(item, deadline) {
    item.state = 'set aside';
    item.deadline = deadline;
    notify(item.id, item.queue[0].memberId, clock.now());
  }

  // Processes everything that has become due. Called before every method,
  // so results are correct even if tick() was not called at the exact deadline.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'set aside' && now >= item.deadline) {
        const expired = item.deadline;
        item.queue.shift(); // the head's hold expires and is removed
        if (item.queue.length === 0) {
          item.state = 'available';
          item.deadline = null;
        } else {
          // The next head gets a fresh 72-hour window, starting at the previous deadline.
          setAside(item, expired + SET_ASIDE_MS);
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.includes(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }

      if (item.state === 'set aside' && item.queue[0].memberId === memberId) {
        // Collection within the window: the hold is fulfilled and removed.
        item.queue.shift();
        item.state = 'lent';
        item.deadline = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      if (item.queue.length === 0) {
        item.state = 'available';
        return;
      }

      setAside(item, clock.now() + SET_ASIDE_MS);
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.includes(memberId)) return 404;
      if (item.state === 'available') return 409; // item-available
      if (item.queue.some((h) => h.memberId === memberId)) return 409; // already-held

      item.queue.push({ memberId });
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside') return null;
      return item.queue[0].memberId;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      const start = item.state === 'set aside' ? 1 : 0;
      return item.queue.slice(start).map((h) => h.memberId);
    },
  };
}
