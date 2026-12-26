const SET_ASIDE_MS = 72 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  let nextHoldId = 1;
  const items = new Map();

  for (const id of ITEMS) {
    // lentTo: memberId or null
    // queue: waiting holds { id, memberId }, in order of placement
    // setAside: { hold, expiresAt } or null
    items.set(id, { lentTo: null, queue: [], setAside: null });
  }

  // Applies every set-aside expiry that is due at `now`.
  // A set-aside expiring at T passes to the next member with expiry T + 72h.
  function settle(item, now) {
    while (item.setAside && now >= item.setAside.expiresAt) {
      const expiredAt = item.setAside.expiresAt;
      item.setAside = null; // expired hold is removed (REQ-6)
      const next = item.queue.shift();
      if (next) {
        item.setAside = { hold: next, expiresAt: expiredAt + SET_ASIDE_MS };
      }
      // Otherwise the item becomes available to all.
    }
  }

  function settleAll() {
    const now = clock.now();
    for (const item of items.values()) {
      settle(item, now);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBERS.includes(memberId)) return false;
      settle(item, clock.now());

      if (item.lentTo !== null) return false;

      if (item.setAside) {
        // Only the reserved member may check out a set-aside item (REQ-10, REQ-11).
        // Callers can identify the reserved member via heldFor().
        if (item.setAside.hold.memberId !== memberId) return false;
        item.setAside = null; // checkout removes the hold (REQ-5)
      }

      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.lentTo === null) return;

      const now = clock.now();
      item.lentTo = null;

      const next = item.queue.shift();
      if (next) {
        // REQ-4: set aside for the head of the queue for 72 hours.
        item.setAside = { hold: next, expiresAt: now + SET_ASIDE_MS };
      }
      // REQ-7: with an empty queue the item is simply available.
    },

    placeHold(memberId, itemId) {
      if (!MEMBERS.includes(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      settle(item, clock.now());

      // REQ-9: only items on loan can be held.
      if (item.lentTo === null) return 409; // ITEM_NOT_ON_LOAN

      // REQ-2 / A3: at most one active hold per member per item.
      const alreadyQueued = item.queue.some((h) => h.memberId === memberId);
      const alreadySetAside = item.setAside !== null && item.setAside.hold.memberId === memberId;
      if (alreadyQueued || alreadySetAside) return 409; // HOLD_ALREADY_EXISTS

      // REQ-1 / REQ-3: append in order of placement.
      item.queue.push({ id: nextHoldId++, memberId });
      return 201;
    },

    tick() {
      settleAll();
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      settle(item, clock.now());

      if (item.setAside) return 'set aside';
      if (item.lentTo !== null) return 'lent';
      return 'available';
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      settle(item, clock.now());

      return item.setAside ? item.setAside.hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      settle(item, clock.now());

      return item.queue.map((h) => h.memberId);
    },
  };
}
