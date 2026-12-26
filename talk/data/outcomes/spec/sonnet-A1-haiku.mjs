const ITEMS = ['saw', 'drill'];
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const HOLD_DAYS = 3;
const GRACE_MS = 1000; // the window ends at 23:59:59.000, so it is valid through 23:59:59.999

export function create(clock) {
  let seq = 0;
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { lentTo: null, ready: null, queue: [] });
  }

  function windowEnd(ms) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + HOLD_DAYS, 23, 59, 59);
  }

  function promote(item, now) {
    if (item.lentTo || item.ready || item.queue.length === 0) return;
    const hold = item.queue.shift();
    hold.status = 'ready';
    hold.readyAt = now;
    hold.expiresAt = windowEnd(now);
    item.ready = hold;
  }

  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      const r = item.ready;
      if (r && now >= r.expiresAt + GRACE_MS) {
        r.status = 'expired';
        r.closedAt = now;
        item.ready = null;
      }
      promote(item, now);
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId) || item.lentTo) return false;
      if (item.ready) {
        if (item.ready.memberId !== memberId) return false;
        item.ready.status = 'collected';
        item.ready.closedAt = clock.now();
        item.ready = null;
      }
      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || !item.lentTo) return;
      item.lentTo = null;
      promote(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      if (!MEMBERS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      const active = item.ready ? [...item.queue, item.ready] : item.queue;
      if (active.some((h) => h.memberId === memberId)) return 409; // already_held
      if (item.lentTo === memberId) return 409;                    // already_borrowed
      if (!item.lentTo && !item.ready) return 409;                 // item_available
      item.queue.push({ seq: ++seq, memberId, createdAt: clock.now(), status: 'waiting' });
      item.queue.sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return null;
      if (item.lentTo) return 'lent';
      if (item.ready) return 'set aside';
      return 'available';
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      return item && item.ready ? item.ready.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.queue.map((h) => h.memberId) : [];
    },
  };
}
