const WINDOW_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const INACTIVE = new Set(); // every member is in good standing

export function create(clock) {
  // item: { state: 'available' | 'lent' | 'set aside', queue: hold[] }
  // hold: { memberId, status: 'Queued' | 'SetAside', setAsideUntil }
  // Invariant: if state is 'set aside', queue[0] is the SetAside hold.
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, { state: 'available', queue: [] });
  }

  // Frees an item at time `from`: hands it to the queue head or puts it on the shelf.
  function release(item, from) {
    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }
    const head = item.queue[0];
    head.status = 'SetAside';
    head.setAsideUntil = from + WINDOW_MS;
    item.state = 'set aside';
  }

  // Processes every set-aside window that has ended (BR-8, BR-9, BR-12).
  // Called at the start of every method, so results are current even without tick().
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'set aside' && item.queue[0].setAsideUntil <= now) {
        const end = item.queue[0].setAsideUntil;
        item.queue.shift(); // head expires and leaves the queue
        release(item, end); // next head gets 72 h from the window end
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;
      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }
      if (item.state === 'set aside' && item.queue[0].memberId === memberId) {
        item.queue.shift(); // hold becomes Collected (BR-10)
        item.state = 'lent';
        return true;
      }
      return false; // lent, or set aside for someone else (BR-7)
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      release(item, clock.now());
    },

    // BR-13 (idempotent replay of Idempotency-Key) is handled by the endpoint layer,
    // which returns the stored response for a repeated key without calling this method.
    placeHold(memberId, itemId) {
      settle();
      if (!MEMBERS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (INACTIVE.has(memberId)) return 403;
      if (item.state !== 'lent') return 409; // ITEM_NOT_ON_LOAN
      if (item.queue.some((h) => h.memberId === memberId)) return 409; // ALREADY_HELD
      item.queue.push({ memberId, status: 'Queued', setAsideUntil: null });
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
      return item && item.state === 'set aside' ? item.queue[0].memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.filter((h) => h.status === 'Queued').map((h) => h.memberId);
    },
  };
}
