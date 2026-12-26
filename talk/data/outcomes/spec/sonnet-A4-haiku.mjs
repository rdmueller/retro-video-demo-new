const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

const STATUS_TEXT = {
  AVAILABLE: 'available',
  LENT: 'lent',
  SET_ASIDE: 'set aside',
  UNAVAILABLE: 'unavailable',
};

export function create(clock) {
  // Item state: { state, borrower }
  const items = new Map([
    ['saw', { state: 'AVAILABLE', borrower: null }],
    ['drill', { state: 'AVAILABLE', borrower: null }],
  ]);

  // Every hold ever placed. Active holds are WAITING or READY.
  const holds = [];
  let seq = 0;

  // Active holds of an item in queue order (creation time, then hold number).
  function queue(itemId) {
    return holds
      .filter(h => h.itemId === itemId && (h.status === 'WAITING' || h.status === 'READY'))
      .sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);
  }

  // Pickup deadline: 23:59:59 (UTC) on the third calendar day after the day of promotion.
  // The whole of second 59 counts as within the deadline.
  function deadlineAfter(ms) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59, 999);
  }

  // Called when an item is back on the shelf (or its READY hold has just expired).
  // Sets the item aside for the first WAITING hold, or makes it AVAILABLE.
  function offer(item, itemId, now) {
    const next = queue(itemId).find(h => h.status === 'WAITING');
    if (next) {
      next.status = 'READY';
      next.deadline = deadlineAfter(now);
      item.state = 'SET_ASIDE';
    } else {
      item.state = 'AVAILABLE';
      item.borrower = null;
    }
  }

  // Applies R7 to every item whose READY hold has passed its deadline.
  function processDue() {
    const now = clock.now();
    for (const [itemId, item] of items) {
      const ready = queue(itemId).find(h => h.status === 'READY');
      if (ready && now > ready.deadline) {
        ready.status = 'EXPIRED';
        offer(item, itemId, now);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      processDue();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.state === 'AVAILABLE') {
        item.state = 'LENT';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'SET_ASIDE') {
        const ready = queue(itemId).find(h => h.status === 'READY');
        if (!ready || ready.memberId !== memberId) return false;
        ready.status = 'FULFILLED';
        item.state = 'LENT';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      processDue();
      const item = items.get(itemId);
      if (!item || item.state !== 'LENT') return;
      item.borrower = null;
      offer(item, itemId, clock.now());
    },

    placeHold(memberId, itemId) {
      processDue();
      if (!MEMBERS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;

      // R1: only lent or set-aside items can be held.
      if (item.state !== 'LENT' && item.state !== 'SET_ASIDE') return 409;

      // R2: the borrower cannot hold the item they have.
      if (item.state === 'LENT' && item.borrower === memberId) return 409;

      // R3: at most one active hold per member and item.
      if (queue(itemId).some(h => h.memberId === memberId)) return 409;

      seq += 1;
      holds.push({
        id: `h_${seq}`,
        seq,
        itemId,
        memberId,
        status: 'WAITING',
        createdAt: clock.now(),
        deadline: null,
      });
      return 201;
    },

    tick() {
      processDue();
    },

    status(itemId) {
      processDue();
      const item = items.get(itemId);
      if (!item) return null;
      return STATUS_TEXT[item.state];
    },

    heldFor(itemId) {
      processDue();
      const ready = queue(itemId).find(h => h.status === 'READY');
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      processDue();
      return queue(itemId)
        .filter(h => h.status === 'WAITING')
        .map(h => h.memberId);
    },
  };
}
