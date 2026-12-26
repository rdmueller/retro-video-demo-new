const HOLD_MS = 3 * 24 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEMS = ['saw', 'drill'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { lentTo: null, reservation: null, queue: [] });
  }
  const outbox = [];

  const notify = (memberId, itemId, message) => {
    outbox.push({ memberId, itemId, message, at: clock.now() });
  };

  const setAside = (itemId, item, now) => {
    const next = item.queue[0];
    item.reservation = {
      itemId,
      memberId: next.memberId,
      reservedAt: now,
      expiresAt: now + HOLD_MS,
    };
    notify(next.memberId, itemId, 'item set aside for you for 3 days');
  };

  const statusOf = (item) => {
    if (item.lentTo !== null) return 'lent';
    if (item.reservation) return 'set aside';
    return 'available';
  };

  const settle = () => {
    const now = clock.now();
    for (const [itemId, item] of items) {
      const r = item.reservation;
      if (!r || now < r.expiresAt) continue;
      item.reservation = null;
      item.queue = item.queue.filter((h) => h.memberId !== r.memberId);
      notify(r.memberId, itemId, 'reservation expired');
      if (item.queue.length > 0) {
        setAside(itemId, item, now);
      }
    }
  };

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.reservation) {
        if (item.reservation.memberId !== memberId) return false;
        item.reservation = null;
        item.queue = item.queue.filter((h) => h.memberId !== memberId);
        item.lentTo = memberId;
        return true;
      }

      if (item.lentTo !== null) return false;
      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.lentTo === null) return;
      item.lentTo = null;
      if (item.queue.length > 0) {
        setAside(itemId, item, clock.now());
      }
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 401;
      if (item.queue.some((h) => h.memberId === memberId)) return 409;
      if (item.lentTo === memberId) return 409;
      if (statusOf(item) === 'available') return 409;
      item.queue.push({ memberId, queuedAt: clock.now() });
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? statusOf(item) : null;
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
      const held = item.reservation ? item.reservation.memberId : null;
      return item.queue
        .filter((h) => h.memberId !== held)
        .map((h) => h.memberId);
    },
  };
}
