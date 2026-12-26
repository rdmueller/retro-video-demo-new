const DAY_MS = 24 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  let seq = 0;
  const members = new Set(MEMBERS);
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { state: 'available', borrower: null, holds: [] });
  }

  const startOfDay = (t) => Math.floor(t / DAY_MS) * DAY_MS;

  // Precondition: the item has no ready hold.
  function advance(item) {
    const next = item.holds.find((h) => h.status === 'waiting');
    if (next) {
      next.status = 'ready';
      next.expiresAt = startOfDay(clock.now()) + 4 * DAY_MS;
      item.state = 'set_aside';
    } else {
      item.state = 'available';
    }
  }

  // Expires every ready hold whose pickup deadline has passed.
  function sweep() {
    const now = clock.now();
    for (const item of items.values()) {
      const ready = item.holds.find((h) => h.status === 'ready');
      if (ready && now >= ready.expiresAt) {
        ready.status = 'expired';
        advance(item);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set_aside') {
        const ready = item.holds.find((h) => h.status === 'ready');
        if (!ready || ready.memberId !== memberId) return false;
        ready.status = 'fulfilled';
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      item.borrower = null;
      advance(item);
    },

    placeHold(memberId, itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;

      const active = item.holds.find(
        (h) =>
          h.memberId === memberId &&
          (h.status === 'waiting' || h.status === 'ready'),
      );
      if (active) return 200;

      if (item.state === 'lent' && item.borrower === memberId) return 409;
      if (item.state === 'available') return 409;

      seq += 1;
      item.holds.push({
        id: `h_${seq}`,
        memberId,
        seq,
        status: 'waiting',
        expiresAt: null,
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
      if (item.state === 'set_aside') return 'set aside';
      if (item.state === 'lent') return 'lent';
      return 'available';
    },

    heldFor(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return null;
      const ready = item.holds.find((h) => h.status === 'ready');
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds
        .filter((h) => h.status === 'waiting')
        .map((h) => h.memberId);
    },
  };
}
