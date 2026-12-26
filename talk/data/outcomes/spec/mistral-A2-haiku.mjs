const HOLD_MS = 72 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // item.state: 'AVAILABLE' | 'LOANED' | 'HELD'
  const items = new Map(
    ITEM_IDS.map((id) => [id, { state: 'AVAILABLE', borrower: null }])
  );
  // Holds in creation order, which is FIFO order (R3).
  // hold.status: 'QUEUED' | 'RESERVED' | 'FULFILLED' | 'EXPIRED' | 'CANCELLED'
  const holds = [];

  const isMember = (memberId) => MEMBER_IDS.includes(memberId);

  const reservationOf = (itemId) =>
    holds.find((h) => h.itemId === itemId && h.status === 'RESERVED') ?? null;

  // R4: give the item to the first queued member, or make it available.
  const promote = (itemId, now) => {
    const item = items.get(itemId);
    const next = holds.find((h) => h.itemId === itemId && h.status === 'QUEUED');
    if (next) {
      next.status = 'RESERVED';
      next.reservedUntil = now + HOLD_MS;
      item.state = 'HELD';
    } else {
      item.state = 'AVAILABLE';
    }
  };

  // R5: expire reservations whose time has passed, promoting the next member.
  const sweep = () => {
    const now = clock.now();
    for (const h of holds) {
      if (h.status === 'RESERVED' && h.reservedUntil < now) {
        h.status = 'EXPIRED';
        promote(h.itemId, now);
      }
    }
  };

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return false;

      if (item.state === 'AVAILABLE') {
        item.state = 'LOANED';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'HELD') {
        const reservation = reservationOf(itemId);
        if (!reservation || reservation.memberId !== memberId) return false;
        // R6: the reserved member collects the item.
        reservation.status = 'FULFILLED';
        item.state = 'LOANED';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.state !== 'LOANED') return;
      item.borrower = null;
      // R4: promote the first queued member, or become available.
      promote(itemId, clock.now());
    },

    placeHold(memberId, itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!isMember(memberId)) return 422;

      // R2: one active hold per (member, item).
      const hasActive = holds.some(
        (h) =>
          h.itemId === itemId &&
          h.memberId === memberId &&
          (h.status === 'QUEUED' || h.status === 'RESERVED')
      );
      if (hasActive) return 409;

      // R1: only while the item is lent out. A member cannot hold an item
      // they currently have on loan.
      if (item.state !== 'LOANED' || item.borrower === memberId) return 422;

      holds.push({
        holdId: nextId++,
        itemId,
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
      if (item.state === 'AVAILABLE') return 'available';
      if (item.state === 'LOANED') return 'lent';
      return 'set aside';
    },

    heldFor(itemId) {
      sweep();
      const reservation = reservationOf(itemId);
      return reservation ? reservation.memberId : null;
    },

    waiting(itemId) {
      sweep();
      return holds
        .filter((h) => h.itemId === itemId && h.status === 'QUEUED')
        .map((h) => h.memberId);
    },
  };
}
