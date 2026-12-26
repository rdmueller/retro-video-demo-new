// Holds on lent-out tools: queue logic without HTTP or a database.

const DAYS_TO_COLLECT = 3;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { lentTo: null, holds: [] }],
    ['drill', { lentTo: null, holds: [] }],
  ]);

  let holdCounter = 0; // tie-breaker for holds created at the same instant

  // Last moment of the third calendar day after the day the item is set aside (UTC).
  const deadlineFor = (readyMs) => {
    const d = new Date(readyMs);
    return Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + DAYS_TO_COLLECT,
      23, 59, 59, 999
    );
  };

  const activeQueue = (item) =>
    item.holds
      .filter((h) => h.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);

  const readyHold = (item) => item.holds.find((h) => h.status === 'ready') ?? null;

  // Makes the first waiting hold ready, starting a new collection period now.
  const promote = (item, now) => {
    const next = activeQueue(item)[0];
    if (!next) return;
    next.status = 'ready';
    next.readyAt = now;
    next.expiresAt = deadlineFor(now);
  };

  // Applies everything that has become due. Run before every operation,
  // so a late tick never grants extra time.
  const settle = () => {
    const now = clock.now();
    for (const item of items.values()) {
      const ready = readyHold(item);
      if (ready && now > ready.expiresAt) {
        ready.status = 'expired';
        ready.closedAt = now;
        ready.closeReason = 'expired';
        promote(item, now);
      }
    }
  };

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !members.has(memberId) || item.lentTo !== null) return false;

      const ready = readyHold(item);
      if (ready) {
        if (ready.memberId !== memberId) return false;
        const now = clock.now();
        ready.status = 'fulfilled';
        ready.closedAt = now;
        ready.closeReason = 'fulfilled';
      }

      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.lentTo === null) return;

      item.lentTo = null;
      promote(item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;

      if (item.lentTo === memberId) return 409; // already_on_loan

      const hasActive = item.holds.some(
        (h) => h.memberId === memberId && (h.status === 'waiting' || h.status === 'ready')
      );
      if (hasActive) return 409; // duplicate_hold

      // Holdable only when lent out or set aside.
      if (item.lentTo === null && !readyHold(item)) return 409; // item_not_holdable

      const now = clock.now();
      holdCounter += 1;
      item.holds.push({
        id: `h_${holdCounter}`,
        itemId,
        memberId,
        status: 'waiting',
        createdAt: now,
        seq: holdCounter,
        readyAt: null,
        expiresAt: null,
        closedAt: null,
        closeReason: null,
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
      if (item.lentTo !== null) return 'lent';
      return readyHold(item) ? 'set aside' : 'available';
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      const ready = item ? readyHold(item) : null;
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? activeQueue(item).map((h) => h.memberId) : [];
    },
  };
}
