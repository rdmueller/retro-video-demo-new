const DAY_MS = 3 * 24 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, {
      status: 'available',   // 'available' | 'lent' | 'set aside'
      borrower: null,
      holds: [],             // { memberId, position, status: 'Queued'|'Reserved'|'Fulfilled'|'Expired' }
      reservedFor: null,
      reservedUntil: null,
    });
  }
  const members = new Set(MEMBER_IDS);

  const activeHolds = (item) =>
    item.holds.filter((h) => h.status === 'Queued' || h.status === 'Reserved');

  const nextQueued = (item) => item.holds.find((h) => h.status === 'Queued') || null;

  const makeAvailable = (item) => {
    item.status = 'available';
    item.reservedFor = null;
    item.reservedUntil = null;
  };

  const setAsideFor = (item, hold, now) => {
    hold.status = 'Reserved';
    item.status = 'set aside';
    item.reservedFor = hold.memberId;
    item.reservedUntil = now + DAY_MS;
  };

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.status === 'set aside' && item.reservedFor === memberId) {
        const hold = item.holds.find((h) => h.memberId === memberId && h.status === 'Reserved');
        if (hold) hold.status = 'Fulfilled';
        item.status = 'lent';
        item.borrower = memberId;
        item.reservedFor = null;
        item.reservedUntil = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      const now = clock.now();
      item.borrower = null;

      const next = nextQueued(item);
      if (next) {
        setAsideFor(item, next, now);
      } else {
        makeAvailable(item);
      }
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 403;
      if (item.status !== 'lent') return 409;
      if (activeHolds(item).some((h) => h.memberId === memberId)) return 409;

      const active = activeHolds(item);
      const position = active.reduce((max, h) => Math.max(max, h.position), 0) + 1;
      item.holds.push({ memberId, position, status: 'Queued' });
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (item.status === 'set aside' && now >= item.reservedUntil) {
          const reserved = item.holds.find((h) => h.status === 'Reserved');
          if (reserved) reserved.status = 'Expired';
          item.reservedFor = null;
          item.reservedUntil = null;

          const next = nextQueued(item);
          if (next) {
            setAsideFor(item, next, now);
          } else {
            makeAvailable(item);
          }
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') return null;
      return item.reservedFor;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds.filter((h) => h.status === 'Queued').map((h) => h.memberId);
    },
  };
}
