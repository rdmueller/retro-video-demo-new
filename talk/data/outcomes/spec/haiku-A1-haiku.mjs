const WINDOW_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map([
    ['saw', { state: 'available', holds: [] }],
    ['drill', { state: 'available', holds: [] }],
  ]);
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let seq = 0;

  const isActive = (h) => h.status === 'waiting' || h.status === 'ready';
  const readyHold = (item) => item.holds.find((h) => h.status === 'ready') ?? null;
  const queue = (item) =>
    item.holds
      .filter((h) => h.status === 'waiting')
      .sort((a, b) => a.placedAt - b.placedAt || a.seq - b.seq);

  // Gives the item to the head of the queue at time `at`, or shelves it if the queue is empty.
  function promote(item, at) {
    const [head] = queue(item);
    if (!head) {
      item.state = 'available';
      return;
    }
    head.status = 'ready';
    head.readyAt = at;
    head.expiresAt = at + WINDOW_MS;
    item.state = 'set aside';
  }

  // Applies all due expiries for one item. The handover time is the previous
  // expiresAt, so the outcome does not depend on when the job actually runs.
  function expire(item) {
    const now = clock.now();
    while (item.state === 'set aside') {
      const h = readyHold(item);
      if (!h || h.expiresAt > now) break;
      h.status = 'expired';
      promote(item, h.expiresAt);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;
      expire(item);
      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }
      if (item.state === 'set aside') {
        const h = readyHold(item);
        if (h && h.memberId === memberId) {
          h.status = 'fulfilled';
          item.state = 'lent';
          return true;
        }
      }
      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return false;
      expire(item);
      if (item.state !== 'lent') return false;
      promote(item, clock.now());
      return true;
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;
      expire(item);
      if (item.state === 'available') return 409;
      if (item.holds.some((h) => h.memberId === memberId && isActive(h))) return 409;
      seq += 1;
      item.holds.push({
        id: `${itemId}-${seq}`,
        seq,
        memberId,
        status: 'waiting',
        placedAt: clock.now(),
        readyAt: null,
        expiresAt: null,
      });
      return 201;
    },

    tick() {
      for (const item of items.values()) expire(item);
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      expire(item);
      if (item.state === 'available') return 'available';
      if (item.state === 'lent') return 'lent';
      return 'set aside';
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      expire(item);
      if (item.state !== 'set aside') return null;
      const h = readyHold(item);
      return h ? h.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      expire(item);
      return queue(item).map((h) => h.memberId);
    },
  };
}
