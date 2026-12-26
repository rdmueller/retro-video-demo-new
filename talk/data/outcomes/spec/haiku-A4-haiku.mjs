const HOLD_MS = 72 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, { state: 'ON_SHELF', loanedTo: null, holds: [] });
  }
  const members = new Set(MEMBER_IDS);

  const isActive = (h) => h.status === 'WAITING' || h.status === 'READY';

  // Passes the item to the first WAITING hold (R2/R4), or shelves it.
  function promote(item, now) {
    const next = item.holds.find((h) => h.status === 'WAITING');
    if (next) {
      next.status = 'READY';
      next.deadline = now + HOLD_MS;
      item.state = 'ON_HOLD';
    } else {
      item.state = 'ON_SHELF';
    }
  }

  // Expires overdue READY holds and passes items on (R4).
  function sweep() {
    const now = clock.now();
    for (const item of items.values()) {
      const ready = item.holds.find((h) => h.status === 'READY');
      if (ready && now > ready.deadline) {
        ready.status = 'EXPIRED';
        promote(item, now);
      }
    }
  }

  const get = (itemId) => items.get(itemId);

  return {
    lend(itemId, memberId) {
      sweep();
      const item = get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'ON_SHELF') {
        item.state = 'ON_LOAN';
        item.loanedTo = memberId;
        return true;
      }

      if (item.state === 'ON_HOLD') {
        const ready = item.holds.find((h) => h.status === 'READY');
        if (!ready || ready.memberId !== memberId) return false;
        ready.status = 'COLLECTED';
        item.state = 'ON_LOAN';
        item.loanedTo = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sweep();
      const item = get(itemId);
      if (!item || item.state !== 'ON_LOAN') return;
      item.loanedTo = null;
      promote(item, clock.now());
    },

    placeHold(memberId, itemId) {
      sweep();
      const item = get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;
      if (item.state === 'ON_SHELF') return 409;
      if (
        item.loanedTo === memberId ||
        item.holds.some((h) => h.memberId === memberId && isActive(h))
      ) {
        return 409;
      }
      item.holds.push({ memberId, status: 'WAITING', deadline: null });
      return 201;
    },

    tick() {
      sweep();
    },

    status(itemId) {
      sweep();
      const item = get(itemId);
      if (!item) return null;
      return { ON_SHELF: 'available', ON_LOAN: 'lent', ON_HOLD: 'set aside' }[item.state];
    },

    heldFor(itemId) {
      sweep();
      const item = get(itemId);
      if (!item) return null;
      const ready = item.holds.find((h) => h.status === 'READY');
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      sweep();
      const item = get(itemId);
      if (!item) return [];
      return item.holds.filter((h) => h.status === 'WAITING').map((h) => h.memberId);
    },
  };
}
