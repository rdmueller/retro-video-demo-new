const DAY = 86400000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { state: 'available', borrower: null, heldFor: null, deadline: 0, queue: [] });
  }
  const members = new Set(MEMBERS);

  // End of the third calendar day after the set-aside day, UTC.
  function deadlineAfter(now) {
    const day = Math.floor(now / DAY);
    return (day + 4) * DAY - 1;
  }

  // Set the item aside for the first waiting hold, or make it available.
  function setAside(item, now) {
    const first = item.queue.find(h => h.state === 'waiting');
    if (!first) {
      item.state = 'available';
      item.heldFor = null;
      item.deadline = 0;
      return;
    }
    first.state = 'ready';
    item.state = 'set aside';
    item.heldFor = first.memberId;
    item.deadline = deadlineAfter(now);
  }

  // Bring state up to date with the clock. Idempotent.
  function sync() {
    const now = clock.now();
    for (const item of items.values()) {
      if (item.state === 'set aside' && now > item.deadline) {
        const holder = item.queue.find(h => h.state === 'ready');
        if (holder) holder.state = 'expired';
        setAside(item, now);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sync();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set aside' && item.heldFor === memberId) {
        const hold = item.queue.find(h => h.state === 'ready' && h.memberId === memberId);
        if (hold) hold.state = 'fulfilled';
        item.state = 'lent';
        item.borrower = memberId;
        item.heldFor = null;
        item.deadline = 0;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      item.borrower = null;
      setAside(item, clock.now());
    },

    placeHold(memberId, itemId) {
      sync();
      if (!members.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.borrower === memberId) return 409;
      const open = item.queue.some(
        h => h.memberId === memberId && (h.state === 'waiting' || h.state === 'ready')
      );
      if (open) return 409;
      item.queue.push({ memberId, state: 'waiting' });
      return 201;
    },

    tick() {
      sync();
    },

    status(itemId) {
      sync();
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      sync();
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.heldFor : null;
    },

    waiting(itemId) {
      sync();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.filter(h => h.state === 'waiting').map(h => h.memberId);
    },
  };
}
