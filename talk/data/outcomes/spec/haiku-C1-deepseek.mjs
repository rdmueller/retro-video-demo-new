const HOLD_WINDOW_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const id of ['saw', 'drill']) {
    items.set(id, {
      status: 'available', // 'available' | 'lent' | 'set aside'
      loanedTo: null,
      holds: [], // placement order (queue order)
    });
  }

  let holdSeq = 0;

  function firstWaiting(item) {
    for (const h of item.holds) {
      if (h.status === 'waiting') return h;
    }
    return null;
  }

  function currentSetAside(item) {
    for (const h of item.holds) {
      if (h.status === 'set_aside') return h;
    }
    return null;
  }

  function assignNext(item, now) {
    const next = firstWaiting(item);
    if (next) {
      next.status = 'set_aside';
      next.setAsideUntil = now + HOLD_WINDOW_MS;
      item.status = 'set aside';
    } else {
      item.status = 'available';
    }
    item.loanedTo = null;
  }

  function processDue() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.status === 'set aside') {
        const h = currentSetAside(item);
        if (!h) {
          item.status = 'available';
          item.loanedTo = null;
          break;
        }
        if (h.setAsideUntil !== null && h.setAsideUntil <= now) {
          h.status = 'expired';
          h.setAsideUntil = null;
          assignNext(item, now);
        } else {
          break;
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      processDue();
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;
      if (item.status === 'lent') return false;

      if (item.status === 'set aside') {
        const h = currentSetAside(item);
        if (!h || h.memberId !== memberId) return false;
        h.status = 'fulfilled';
        h.setAsideUntil = null;
        item.status = 'lent';
        item.loanedTo = memberId;
        return true;
      }

      item.status = 'lent';
      item.loanedTo = memberId;
      return true;
    },

    giveBack(itemId) {
      processDue();
      const item = items.get(itemId);
      if (!item) return;
      if (item.status !== 'lent') return;
      item.loanedTo = null;
      assignNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      processDue();
      if (!members.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;

      if (item.status === 'available') return 409; // ITEM_AVAILABLE

      if (item.status === 'lent' && item.loanedTo === memberId) return 409; // ON_LOAN_TO_CALLER

      const hasOpen = item.holds.some(
        (h) =>
          h.memberId === memberId &&
          (h.status === 'waiting' || h.status === 'set_aside')
      );
      if (hasOpen) return 409; // HOLD_EXISTS

      item.holds.push({
        holdId: 'hold-' + ++holdSeq,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: clock.now(),
        setAsideUntil: null,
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
      return item.status;
    },

    heldFor(itemId) {
      processDue();
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') return null;
      const h = currentSetAside(item);
      return h ? h.memberId : null;
    },

    waiting(itemId) {
      processDue();
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds
        .filter((h) => h.status === 'waiting')
        .map((h) => h.memberId);
    },
  };
}
