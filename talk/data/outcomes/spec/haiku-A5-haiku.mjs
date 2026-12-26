export function create(clock) {
  const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
  const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, { id, lentTo: null, hold: null, reservedUntil: null });
  }

  const holds = [];
  let seq = 0;
  let nextHoldId = 1;

  const now = () => clock.now();

  const waitingOf = (itemId) =>
    holds
      .filter((h) => h.itemId === itemId && h.status === 'waiting')
      .sort((a, b) => a.placedAt - b.placedAt || a.seq - b.seq);

  function activate(item, hold, t) {
    hold.status = 'active';
    hold.activatedAt = t;
    hold.expiresAt = t + WINDOW_MS;
    item.hold = hold;
    item.reservedUntil = hold.expiresAt;
  }

  // Hands the item to the head of the queue, or makes it available.
  function handoff(item, t) {
    const next = waitingOf(item.id)[0];
    if (next) {
      activate(item, next, t);
    } else {
      item.hold = null;
      item.reservedUntil = null;
    }
  }

  // Applies any due expiry for one item. Idempotent.
  function settle(itemId) {
    const item = items.get(itemId);
    if (!item) return;
    const t = now();
    while (item.hold && t >= item.hold.expiresAt) {
      item.hold.status = 'expired';
      item.hold = null;
      item.reservedUntil = null;
      handoff(item, t);
    }
  }

  function settleAll() {
    for (const id of items.keys()) settle(id);
  }

  return {
    lend(itemId, memberId) {
      settle(itemId);
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;
      if (item.lentTo) return false;
      if (item.hold) {
        if (item.hold.memberId !== memberId) return false;
        item.hold.status = 'fulfilled';
        item.hold = null;
        item.reservedUntil = null;
      }
      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      settle(itemId);
      const item = items.get(itemId);
      if (!item || !item.lentTo) return;
      item.lentTo = null;
      handoff(item, now());
    },

    placeHold(memberId, itemId) {
      settle(itemId);
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 403;
      if (!item.lentTo && !item.hold) return 409; // item_not_on_loan
      const open = holds.some(
        (h) =>
          h.itemId === itemId &&
          h.memberId === memberId &&
          (h.status === 'waiting' || h.status === 'active')
      );
      if (open) return 409; // already_holding
      holds.push({
        id: nextHoldId++,
        seq: seq++,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: now(),
        activatedAt: null,
        expiresAt: null,
      });
      return 201;
    },

    tick() {
      settleAll();
    },

    status(itemId) {
      settle(itemId);
      const item = items.get(itemId);
      if (!item) return null;
      if (item.lentTo) return 'lent';
      if (item.hold) return 'set aside';
      return 'available';
    },

    heldFor(itemId) {
      settle(itemId);
      const item = items.get(itemId);
      return item && item.hold ? item.hold.memberId : null;
    },

    waiting(itemId) {
      settle(itemId);
      return waitingOf(itemId).map((h) => h.memberId);
    },
  };
}
