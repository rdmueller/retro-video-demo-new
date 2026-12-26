const DAY_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, {
      status: 'available',   // 'available' | 'lent' | 'set aside'
      lentTo: null,
      setAsideFor: null,
      expiresAt: null,
      queue: [],             // waiting members in FIFO order, excluding the one set aside for
    });
  }
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function setAside(item, memberId, from) {
    item.status = 'set aside';
    item.setAsideFor = memberId;
    item.expiresAt = from + DAY_MS;
  }

  // Applies every set-aside window that has run out (BR-08).
  function sweep() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.status === 'set aside' && item.expiresAt <= now) {
        item.setAsideFor = null;
        item.expiresAt = null;
        if (item.queue.length > 0) {
          setAside(item, item.queue.shift(), now);
        } else {
          item.status = 'available';
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.lentTo = memberId;
        return true;
      }

      // Collection within the window (BR-09): the queue is kept unchanged.
      if (item.status === 'set aside' && item.setAsideFor === memberId) {
        item.status = 'lent';
        item.lentTo = memberId;
        item.setAsideFor = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.lentTo = null;
      if (item.queue.length === 0) {
        item.status = 'available';          // BR-07
        return;
      }
      setAside(item, item.queue.shift(), clock.now()); // BR-04, BR-05
    },

    placeHold(memberId, itemId) {
      sweep();
      if (!members.has(memberId)) return 400;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status !== 'lent') return 409;   // BR-01
      if (item.queue.includes(memberId)) return 200; // BR-02: existing position kept
      item.queue.push(memberId);                // BR-03
      return 201;
    },

    tick() {
      sweep();
    },

    status(itemId) {
      sweep();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      sweep();
      const item = items.get(itemId);
      return item && item.status === 'set aside' ? item.setAsideFor : null;
    },

    waiting(itemId) {
      sweep();
      const item = items.get(itemId);
      return item ? [...item.queue] : [];
    },
  };
}
