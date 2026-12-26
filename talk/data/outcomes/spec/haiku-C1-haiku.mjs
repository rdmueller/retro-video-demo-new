const WINDOW_MS = 72 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  let holdSeq = 0;
  const members = new Set(MEMBERS);
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { loanedTo: null, holds: [] });
  }

  // Set the first waiting hold (queue order = placement order) aside from the given instant.
  function setAsideNext(item, from) {
    const next = item.holds.find((h) => h.status === 'waiting');
    if (next) {
      next.status = 'set_aside';
      next.setAsideUntil = from + WINDOW_MS;
    }
  }

  // Bring state up to date with the current time.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      let due;
      while ((due = item.holds.find((h) => h.status === 'set_aside' && h.setAsideUntil <= now))) {
        due.status = 'expired';
        setAsideNext(item, due.setAsideUntil);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;
      if (item.loanedTo !== null) return false;

      const reserved = item.holds.find((h) => h.status === 'set_aside');
      if (reserved) {
        if (reserved.memberId !== memberId) return false;
        reserved.status = 'fulfilled';
      }
      item.loanedTo = memberId;
      return true;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.loanedTo === null) return;
      item.loanedTo = null;
      setAsideNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      if (!members.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.loanedTo === null) return 409; // ITEM_AVAILABLE
      if (item.loanedTo === memberId) return 409; // ON_LOAN_TO_CALLER
      const open = item.holds.some(
        (h) => h.memberId === memberId && (h.status === 'waiting' || h.status === 'set_aside'),
      );
      if (open) return 409; // HOLD_EXISTS

      item.holds.push({
        holdId: `h${++holdSeq}`,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: clock.now(),
        setAsideUntil: null,
      });
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return null;
      if (item.loanedTo !== null) return 'lent';
      if (item.holds.some((h) => h.status === 'set_aside')) return 'set aside';
      return 'available';
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return null;
      const reserved = item.holds.find((h) => h.status === 'set_aside');
      return reserved ? reserved.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds.filter((h) => h.status === 'waiting').map((h) => h.memberId);
    },
  };
}
