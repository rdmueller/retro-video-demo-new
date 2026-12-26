const WINDOW_MS = 72 * 60 * 60 * 1000; // fixed 72-hour reservation window
const MAX_QUEUE = 10;                  // max active holds per item
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // item: { status: 'AVAILABLE' | 'LOANED' | 'RESERVED', borrower, holds }
  // hold: { memberId, status: 'QUEUED' | 'RESERVED' | 'FULFILLED' | 'EXPIRED' | 'CANCELLED',
  //         createdAt, reservedUntil }
  // holds are kept in creation order, which is the FIFO order.
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, { status: 'AVAILABLE', borrower: null, holds: [] });
  }

  const isMember = (memberId) => MEMBER_IDS.includes(memberId);

  const activeHolds = (item) =>
    item.holds.filter((h) => h.status === 'QUEUED' || h.status === 'RESERVED');

  const reservedHold = (item) =>
    item.holds.find((h) => h.status === 'RESERVED') || null;

  // Moves the first QUEUED hold to RESERVED, or makes the item AVAILABLE if none is waiting.
  function promoteNext(item, now) {
    const next = item.holds.find((h) => h.status === 'QUEUED');
    if (next) {
      next.status = 'RESERVED';
      next.reservedUntil = now + WINDOW_MS;
      item.status = 'RESERVED';
    } else {
      item.status = 'AVAILABLE';
    }
  }

  // Applies every change that has become due. Runs before each operation,
  // so behaviour does not depend on whether tick() was called in time.
  function sweep() {
    const now = clock.now();
    for (const item of items.values()) {
      const hold = reservedHold(item);
      if (hold && now >= hold.reservedUntil) {
        hold.status = 'EXPIRED';
        hold.reservedUntil = null;
        promoteNext(item, now);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return false;

      if (item.status === 'AVAILABLE') {
        item.status = 'LOANED';
        item.borrower = memberId;
        return true;
      }

      if (item.status === 'RESERVED') {
        const hold = reservedHold(item);
        if (!hold || hold.memberId !== memberId) return false;
        hold.status = 'FULFILLED';
        hold.reservedUntil = null;
        item.status = 'LOANED';
        item.borrower = memberId;
        return true;
      }

      return false; // already lent
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.status !== 'LOANED') return;
      item.borrower = null;
      promoteNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return 404;

      // Holds are only permitted while the item is LOANED.
      if (item.status !== 'LOANED') return 409;

      // The member already has the item, so there is nothing to wait for.
      if (item.borrower === memberId) return 409;

      const queue = activeHolds(item);
      if (queue.some((h) => h.memberId === memberId)) return 409;
      if (queue.length >= MAX_QUEUE) return 422;

      item.holds.push({
        memberId,
        status: 'QUEUED',
        createdAt: clock.now(),
        reservedUntil: null,
      });
      return 201;
    },

    tick() {
      sweep();
    },

    status(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return null;
      switch (item.status) {
        case 'AVAILABLE': return 'available';
        case 'LOANED': return 'lent';
        case 'RESERVED': return 'set aside';
        default: return null;
      }
    },

    heldFor(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return null;
      const hold = reservedHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds
        .filter((h) => h.status === 'QUEUED')
        .map((h) => h.memberId);
    },
  };
}
