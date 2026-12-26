const WINDOW_MS = 259_200_000; // 3 days
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEMS = ['saw', 'drill'];

export function create(clock) {
  let holdSeq = 0;
  const items = new Map();

  for (const id of ITEMS) {
    items.set(id, {
      id,
      status: 'available',        // 'available' | 'lent' | 'set aside'
      borrower: null,
      setAsideFor: null,
      expiresAt: null,
      holds: [],                  // per-item hold queue (all statuses kept for history)
    });
  }

  const now = () => clock.now();

  // Deterministic UUID-shaped ids: lexicographic order equals creation order.
  function newHoldId() {
    holdSeq += 1;
    return `00000000-0000-4000-8000-${String(holdSeq).padStart(12, '0')}`;
  }

  function byQueueOrder(a, b) {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  function queued(item) {
    return item.holds.filter((h) => h.status === 'queued').sort(byQueueOrder);
  }

  function setAside(item, hold, startMs) {
    hold.status = 'set-aside';
    hold.expiresAt = startMs + WINDOW_MS;
    item.status = 'set aside';
    item.setAsideFor = hold.memberId;
    item.expiresAt = startMs + WINDOW_MS;
  }

  // Applies every transition that has become due for one item.
  // A new window starts exactly when the previous one ended, so
  // several missed expiries cascade deterministically.
  function sweepItem(item) {
    const t = now();
    while (item.status === 'set aside' && t >= item.expiresAt) {
      const head = item.holds.find((h) => h.status === 'set-aside');
      if (head) {
        head.status = 'expired';
      }
      const next = queued(item)[0];
      if (!next) {
        item.status = 'available';
        item.setAsideFor = null;
        item.expiresAt = null;
        break;
      }
      setAside(item, next, item.expiresAt);
    }
  }

  function sweepAll() {
    for (const item of items.values()) sweepItem(item);
  }

  return {
    lend(itemId, memberId) {
      sweepAll();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      // Collection of a set-aside item by the member it is held for.
      if (item.status === 'set aside' && item.setAsideFor === memberId) {
        const head = item.holds.find((h) => h.status === 'set-aside');
        if (head) head.status = 'fulfilled';
        item.status = 'lent';
        item.borrower = memberId;
        item.setAsideFor = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      sweepAll();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.borrower = null;
      const next = queued(item)[0];
      if (!next) {
        item.status = 'available';
        return;
      }
      setAside(item, next, now());
    },

    placeHold(memberId, itemId) {
      sweepAll();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 404;
      if (item.status !== 'lent') return 400;
      if (item.borrower === memberId) return 409;

      const alreadyActive = item.holds.some(
        (h) => h.memberId === memberId && (h.status === 'queued' || h.status === 'set-aside'),
      );
      if (alreadyActive) return 409;

      item.holds.push({
        id: newHoldId(),
        memberId,
        createdAt: now(),
        status: 'queued',
        expiresAt: null,
      });
      return 201;
    },

    tick() {
      sweepAll();
    },

    status(itemId) {
      sweepAll();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      sweepAll();
      const item = items.get(itemId);
      return item && item.status === 'set aside' ? item.setAsideFor : null;
    },

    waiting(itemId) {
      sweepAll();
      const item = items.get(itemId);
      if (!item) return [];
      return queued(item).map((h) => h.memberId);
    },
  };
}
