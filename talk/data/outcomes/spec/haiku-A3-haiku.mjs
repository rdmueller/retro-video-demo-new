const WINDOW_MS = 72 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, {
      state: 'AVAILABLE',   // 'AVAILABLE' | 'ON_LOAN' | 'SET_ASIDE'
      loanedTo: null,
      reservedFor: null,
      deadline: null,       // pickupDeadline in ms (UTC)
      queue: [],            // active holds in placement order: { memberId, state: 'QUEUED' | 'READY' }
    });
  }

  // Makes the head QUEUED hold READY with a 72h window starting at `from`,
  // or makes the item AVAILABLE if nobody is waiting.
  function promote(item, from) {
    const next = item.queue.find((h) => h.state === 'QUEUED');
    if (!next) {
      item.state = 'AVAILABLE';
      item.reservedFor = null;
      item.deadline = null;
      return;
    }
    next.state = 'READY';
    item.state = 'SET_ASIDE';
    item.reservedFor = next.memberId;
    item.deadline = from + WINDOW_MS;
  }

  // Rule 7. Applied repeatedly so that a long time jump expires every
  // overdue window in turn. Each step is driven by the previous deadline,
  // so running it again with no new due work changes nothing.
  function expire(item) {
    while (item.state === 'SET_ASIDE' && item.deadline <= clock.now()) {
      const expiredAt = item.deadline;
      item.queue = item.queue.filter((h) => h.state !== 'READY');
      promote(item, expiredAt);
    }
  }

  function sync() {
    for (const item of items.values()) expire(item);
  }

  return {
    lend(itemId, memberId) {
      sync();
      const item = items.get(itemId);
      if (!item) return false;

      if (item.state === 'AVAILABLE') {
        item.state = 'ON_LOAN';
        item.loanedTo = memberId;
        return true;
      }

      if (item.state === 'SET_ASIDE' && item.reservedFor === memberId) {
        // Rule 6: the reserved hold is fulfilled and leaves the queue.
        item.queue = item.queue.filter((h) => h.state !== 'READY');
        item.state = 'ON_LOAN';
        item.loanedTo = memberId;
        item.reservedFor = null;
        item.deadline = null;
        return true;
      }

      // ON_LOAN (rule 3 covers the holder's own loan) or SET_ASIDE for someone else (rule 5).
      return false;
    },

    giveBack(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item || item.state !== 'ON_LOAN') return;

      // Rule 4.
      item.loanedTo = null;
      promote(item, clock.now());
    },

    placeHold(memberId, itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBER_IDS.includes(memberId)) return 403;

      // Rule 1.
      if (item.state === 'AVAILABLE') return 409;
      // Rule 3.
      if (item.state === 'ON_LOAN' && item.loanedTo === memberId) return 409;
      // Rule 2.
      if (item.queue.some((h) => h.memberId === memberId)) return 409;

      item.queue.push({ memberId, state: 'QUEUED' });
      return 201;
    },

    tick() {
      sync();
    },

    status(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return null;
      switch (item.state) {
        case 'AVAILABLE': return 'available';
        case 'ON_LOAN': return 'lent';
        case 'SET_ASIDE': return 'set aside';
        default: return null;
      }
    },

    heldFor(itemId) {
      sync();
      const item = items.get(itemId);
      return item && item.state === 'SET_ASIDE' ? item.reservedFor : null;
    },

    waiting(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue
        .filter((h) => h.state === 'QUEUED')
        .map((h) => h.memberId);
    },
  };
}
