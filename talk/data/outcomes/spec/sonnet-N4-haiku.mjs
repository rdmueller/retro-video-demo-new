const DAY = 24 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

// Pickup window: from the set-aside day until 23:59 UTC on the third calendar day after it.
// The window end is stored as the exclusive instant 00:00 UTC on the fourth day after the set-aside day.
function windowEndFor(at) {
  return Math.floor(at / DAY) * DAY + 4 * DAY;
}

export function create(clock) {
  // item: { status, lentTo, heldFor, windowEnd, queue }
  // queue entry: { memberId, state } with state in 'waiting' | 'ready' | 'fulfilled' | 'expired' | 'cancelled'
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { status: 'available', lentTo: null, heldFor: null, windowEnd: 0, queue: [] });
  }

  // Sets the item aside for the first waiting hold, or makes it available if none is left.
  function offerNext(item, at) {
    const next = item.queue.find((h) => h.state === 'waiting');
    if (next) {
      next.state = 'ready';
      item.status = 'set aside';
      item.heldFor = next.memberId;
      item.windowEnd = windowEndFor(at);
    } else {
      item.status = 'available';
      item.heldFor = null;
      item.windowEnd = 0;
    }
  }

  function tick() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.status === 'set aside' && now >= item.windowEnd) {
        const at = item.windowEnd;
        const hold = item.queue.find((h) => h.state === 'ready');
        if (hold) hold.state = 'expired';
        offerNext(item, at);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      tick();
      const item = items.get(itemId);
      if (!item || !MEMBERS.includes(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.lentTo = memberId;
        return true;
      }

      if (item.status === 'set aside' && item.heldFor === memberId) {
        const hold = item.queue.find((h) => h.memberId === memberId && h.state === 'ready');
        if (hold) hold.state = 'fulfilled';
        item.status = 'lent';
        item.lentTo = memberId;
        item.heldFor = null;
        item.windowEnd = 0;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      tick();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;
      item.status = 'available';
      item.lentTo = null;
      offerNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      tick();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.includes(memberId)) return 401;
      if (item.status === 'available') return 409;
      if (item.lentTo === memberId) return 409;
      const hasActive = item.queue.some(
        (h) => h.memberId === memberId && (h.state === 'waiting' || h.state === 'ready')
      );
      if (hasActive) return 409;
      item.queue.push({ memberId, state: 'waiting' });
      return 201;
    },

    tick() {
      tick();
    },

    status(itemId) {
      tick();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      tick();
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') return null;
      return item.heldFor;
    },

    waiting(itemId) {
      tick();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.filter((h) => h.state === 'waiting').map((h) => h.memberId);
    },
  };
}
