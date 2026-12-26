const AVAILABLE = 'available';
const LENT = 'lent';
const SET_ASIDE = 'set aside';

// Last millisecond of 23:59 UTC on the third calendar day after the given instant.
function pickupDeadline(atMs) {
  const d = new Date(atMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59, 999);
}

function newItem() {
  return { status: AVAILABLE, borrower: null, queue: [], deadline: null };
}

export function create(clock) {
  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()],
  ]);

  // Frees the item after it was returned or after a hold expired.
  // With a non-empty queue the item is set aside for queue[0] (R5, R9),
  // and that member is to be emailed the deadline (R6). Otherwise it becomes available (R10).
  function release(item, atMs) {
    item.borrower = null;
    if (item.queue.length === 0) {
      item.status = AVAILABLE;
      item.deadline = null;
    } else {
      item.status = SET_ASIDE;
      item.deadline = pickupDeadline(atMs);
    }
  }

  // Applies every expiry that has become due, in chronological order (R8, R9, R10).
  // Each call is synchronous, so simultaneous requests are handled one at a time (R11).
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.status === SET_ASIDE && item.deadline < now) {
        const expiredAt = item.deadline + 1;
        item.queue.shift();
        release(item, expiredAt);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item) return false;
      if (item.status === AVAILABLE) {
        item.status = LENT;
        item.borrower = memberId;
        return true;
      }
      // R7: while set aside, only the designated member may borrow.
      if (item.status === SET_ASIDE && item.queue[0] === memberId) {
        item.queue.shift();
        item.status = LENT;
        item.borrower = memberId;
        item.deadline = null;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.status !== LENT) return;
      release(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status === AVAILABLE) return 409;          // R2: ITEM_AVAILABLE
      if (item.borrower === memberId) return 409;         // R4: ALREADY_BORROWED
      if (item.queue.includes(memberId)) return 409;      // R3: ALREADY_HELD
      item.queue.push(memberId);                          // R1
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.status : undefined;
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      return item && item.status === SET_ASIDE ? item.queue[0] : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      return item.status === SET_ASIDE ? item.queue.slice(1) : item.queue.slice();
    },
  };
}
