const DAY_MS = 24 * 60 * 60 * 1000;
const SET_ASIDE_MS = 3 * DAY_MS;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    // queue[0] is the head (position 1). While set aside, the head is the reserved member.
    items.set(id, { state: 'available', queue: [], expiresAt: null });
  }
  const members = new Set(MEMBER_IDS);
  const notifications = []; // BR-11: record of notifications sent

  function notify(memberId, itemId, reason) {
    notifications.push({ memberId, itemId, reason, at: clock.now() });
  }

  // Applies every set-aside window that has ended (BR-05, BR-06).
  // Idempotent; called at the start of every operation so results are always current.
  function settle() {
    const now = clock.now();
    for (const [itemId, it] of items) {
      while (it.state === 'set aside' && it.expiresAt <= now) {
        it.queue.shift(); // the head did not collect in time
        if (it.queue.length === 0) {
          it.state = 'available';
          it.expiresAt = null;
          break;
        }
        // The next member's window starts when the previous one ended.
        it.expiresAt += SET_ASIDE_MS;
        notify(it.queue[0], itemId, 'reserved');
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const it = items.get(itemId);
      if (!it || !members.has(memberId)) return false;

      if (it.state === 'available') {
        it.state = 'lent';
        return true;
      }

      // BR-10: the reserved head collects within the window.
      if (it.state === 'set aside' && it.queue[0] === memberId) {
        it.queue.shift(); // remove their hold
        it.state = 'lent';
        it.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      settle();
      const it = items.get(itemId);
      if (!it || it.state !== 'lent') return;

      if (it.queue.length === 0) {
        it.state = 'available';
        return;
      }

      // BR-04, BR-05, BR-11: set aside for the head for 3 days and notify.
      it.state = 'set aside';
      it.expiresAt = clock.now() + SET_ASIDE_MS;
      notify(it.queue[0], itemId, 'set-aside');
    },

    placeHold(memberId, itemId) {
      settle();
      const it = items.get(itemId);
      if (!it) return 404;
      if (!members.has(memberId)) return 401;
      // BR-07: only lent or set-aside items accept holds (BR-03 allows set aside).
      if (it.state === 'available') return 409;
      // BR-08: one active hold per member per item.
      if (it.queue.includes(memberId)) return 409;
      // BR-02: append at the tail.
      it.queue.push(memberId);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const it = items.get(itemId);
      return it ? it.state : undefined;
    },

    heldFor(itemId) {
      settle();
      const it = items.get(itemId);
      return it && it.state === 'set aside' ? it.queue[0] : null;
    },

    waiting(itemId) {
      settle();
      const it = items.get(itemId);
      if (!it) return [];
      return it.state === 'set aside' ? it.queue.slice(1) : it.queue.slice();
    },
  };
}
