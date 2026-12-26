export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { status: 'available', borrower: null, holds: [] }],
    ['drill', { status: 'available', borrower: null, holds: [] }]
  ]);
  let nextHoldId = 1;

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'ready') || null;
  }

  function nextWaitingHold(item) {
    return item.holds.find(hold => hold.status === 'waiting') || null;
  }

  function pickupDeadline(setAsideAt) {
    const date = new Date(setAsideAt);
    date.setUTCDate(date.getUTCDate() + 3);
    date.setUTCHours(23, 59, 59, 0);
    return date.getTime();
  }

  function setAside(item, hold, at) {
    hold.status = 'ready';
    hold.pickupUntil = pickupDeadline(at);
    item.status = 'set aside';
    item.borrower = null;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;
      if (item.status === 'lent') return false;

      if (item.status === 'set aside') {
        const hold = readyHold(item);
        if (!hold || hold.memberId !== memberId) return false;
        hold.status = 'fulfilled';
      }

      item.status = 'lent';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.borrower = null;
      const hold = nextWaitingHold(item);

      if (hold) {
        setAside(item, hold, clock.now());
      } else {
        item.status = 'available';
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status === 'available') return 409;

      const duplicate = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
      );
      if (duplicate) return 409;
      if (item.status === 'lent' && item.borrower === memberId) return 409;

      item.holds.push({
        id: nextHoldId++,
        itemId,
        memberId,
        createdAt: clock.now(),
        status: 'waiting',
        pickupUntil: null
      });
      return 201;
    },

    tick() {
      const at = clock.now();

      for (const item of items.values()) {
        if (item.status !== 'set aside') continue;

        const hold = readyHold(item);
        if (!hold || at <= hold.pickupUntil) continue;

        hold.status = 'expired';
        const next = nextWaitingHold(item);

        if (next) {
          setAside(item, next, at);
        } else {
          item.status = 'available';
          item.borrower = null;
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') return null;
      const hold = readyHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds
        .filter(hold => hold.status === 'waiting')
        .map(hold => hold.memberId);
    }
  };
}
