const DAY_MS = 24 * 60 * 60 * 1000;
const RESERVATION_MS = 3 * DAY_MS;

const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, {
      status: 'available',   // 'available' | 'lent' | 'reserved'
      borrower: null,
      reservedFor: null,
      reservedUntil: null,
      reservedHold: null,
      holds: [],             // in creation order; FIFO queue = holds with status 'queued'
    });
  }

  const memberExists = (memberId) => MEMBERS.includes(memberId);
  const getItem = (itemId) => items.get(itemId) ?? null;

  // Rule 2: offer the item to the oldest queued hold, window starting at `from`.
  function promote(item, from) {
    const next = item.holds.find((h) => h.status === 'queued') ?? null;
    item.reservedHold = next;
    if (next) {
      next.status = 'reserved';
      next.reservedUntil = from + RESERVATION_MS;
      item.status = 'reserved';
      item.reservedFor = next.memberId;
      item.reservedUntil = next.reservedUntil;
    } else {
      item.status = 'available';
      item.borrower = null;
      item.reservedFor = null;
      item.reservedUntil = null;
    }
  }

  // Rule 3 (lazy enforcement): expire lapsed windows and re-apply rule 2.
  // Each new window starts when the previous one lapsed, so chained
  // expiries that are already due are all processed in this call.
  function settle(item) {
    const now = clock.now();
    while (item.status === 'reserved' && now >= item.reservedUntil) {
      const lapsedAt = item.reservedUntil;
      item.reservedHold.status = 'expired';
      promote(item, lapsedAt);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = getItem(itemId);
      if (!item || !memberExists(memberId)) return false;
      settle(item);

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      // Rule 4: the reserved member checks out the set-aside item.
      if (item.status === 'reserved' && item.reservedFor === memberId) {
        item.reservedHold.status = 'fulfilled';
        item.reservedHold = null;
        item.reservedFor = null;
        item.reservedUntil = null;
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = getItem(itemId);
      if (!item) return;
      settle(item);
      if (item.status !== 'lent') return;

      item.borrower = null;
      promote(item, clock.now());
    },

    placeHold(memberId, itemId) {
      const item = getItem(itemId);
      if (!item) return 404;
      if (!memberExists(memberId)) return 403;
      settle(item);

      // Rule: holds only while lent.
      if (item.status !== 'lent') return 409;
      // A borrower cannot queue for the item they already have.
      if (item.borrower === memberId) return 409;
      // At most one active hold per (tool, member).
      const hasActive = item.holds.some(
        (h) => h.memberId === memberId && (h.status === 'queued' || h.status === 'reserved')
      );
      if (hasActive) return 409;

      item.holds.push({ memberId, status: 'queued', reservedUntil: null });
      return 201;
    },

    tick() {
      for (const item of items.values()) {
        settle(item);
      }
    },

    status(itemId) {
      const item = getItem(itemId);
      if (!item) return null;
      settle(item);
      return item.status === 'reserved' ? 'set aside' : item.status;
    },

    heldFor(itemId) {
      const item = getItem(itemId);
      if (!item) return null;
      settle(item);
      return item.reservedFor ?? null;
    },

    waiting(itemId) {
      const item = getItem(itemId);
      if (!item) return [];
      settle(item);
      return item.holds
        .filter((h) => h.status === 'queued')
        .map((h) => h.memberId);
    },
  };
}
