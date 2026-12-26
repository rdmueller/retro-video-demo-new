// Hold window: 3 days in milliseconds. Kept as a named constant so it is configurable (NFR-3).
const HOLD_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // item: { status: 'available' | 'lent' | 'set aside', borrower, queue: [{memberId, placedAt, seq}], reservation: {memberId, expiresAt} | null }
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, { status: 'available', borrower: null, queue: [], reservation: null });
  }
  const members = new Set(MEMBER_IDS);
  let seq = 0;

  // Processes every reservation that has come due (REQ-7, extension 6a).
  // Expiry is chained from the previous expiry time, so the outcome does not
  // depend on how late tick() is called. Notifications (REQ-11) are an optional
  // feature and are disabled here.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.reservation && now >= item.reservation.expiresAt) {
        const expiredAt = item.reservation.expiresAt;
        const expiredMember = item.reservation.memberId;
        item.queue = item.queue.filter((h) => h.memberId !== expiredMember);
        // Notify expiredMember here if notifications are enabled.

        if (item.queue.length > 0) {
          item.reservation = {
            memberId: item.queue[0].memberId,
            expiresAt: expiredAt + HOLD_WINDOW_MS,
          };
          item.status = 'set aside';
        } else {
          item.reservation = null;
          item.status = 'available';
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;
      if (item.status === 'lent') return false;

      if (item.status === 'set aside') {
        if (item.reservation.memberId !== memberId) return false; // REQ-8
        item.queue = item.queue.filter((h) => h.memberId !== memberId);
        item.reservation = null;
      }

      item.status = 'lent';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      const now = clock.now();
      item.borrower = null;
      if (item.queue.length > 0) {                          // REQ-5
        item.status = 'set aside';
        item.reservation = {
          memberId: item.queue[0].memberId,
          expiresAt: now + HOLD_WINDOW_MS,
        };
        // Notify the reserved member here if notifications are enabled.
      } else {                                              // REQ-6
        item.status = 'available';
        item.reservation = null;
      }
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;

      // REQ-3 and REQ-4: the current borrower or a queued member already holds the item.
      if (item.borrower === memberId || item.queue.some((h) => h.memberId === memberId)) {
        return 409; // ALREADY_HELD
      }

      // REQ-2: the item is not on loan.
      if (item.status !== 'lent') return 409; // ITEM_AVAILABLE

      // REQ-1 and REQ-10: append in time order, with seq as a tie-breaker.
      item.queue.push({ memberId, placedAt: clock.now(), seq: seq++ });
      item.queue.sort((a, b) => a.placedAt - b.placedAt || a.seq - b.seq);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      return item && item.reservation ? item.reservation.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      const reservedFor = item.reservation ? item.reservation.memberId : null;
      return item.queue
        .filter((h) => h.memberId !== reservedFor)
        .map((h) => h.memberId);
    },
  };
}
