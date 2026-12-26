export function create(clock) {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldId = 1;

  function newItem() {
    return {
      status: 'available',
      loanedTo: null,
      setAsideFor: null,
      setAsideExpiresAt: null,
      setAsideHold: null,
      queue: []
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function clearSetAside(item) {
    item.setAsideFor = null;
    item.setAsideExpiresAt = null;
    item.setAsideHold = null;
  }

  function setAsideNext(item, from) {
    const hold = item.queue.shift();

    if (!hold) {
      item.status = 'available';
      item.loanedTo = null;
      clearSetAside(item);
      return;
    }

    hold.status = 'set aside';
    item.status = 'set aside';
    item.loanedTo = null;
    item.setAsideHold = hold;
    item.setAsideFor = hold.memberId;
    item.setAsideExpiresAt = from + THREE_DAYS;
  }

  function advanceQueue(item, now) {
    if (item.setAsideHold) {
      item.setAsideHold.status = 'cancelled';
    }
    clearSetAside(item);
    setAsideNext(item, now);
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.loanedTo = memberId;
        clearSetAside(item);
        return true;
      }

      if (item.status !== 'set aside' || item.setAsideFor !== memberId) {
        return false;
      }

      if (clock.now() >= item.setAsideExpiresAt) return false;

      if (item.setAsideHold) {
        item.setAsideHold.status = 'fulfilled';
      }
      item.status = 'lent';
      item.loanedTo = memberId;
      clearSetAside(item);
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;
      setAsideNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status !== 'lent') return 409;

      const alreadyHeld = item.queue.some(hold => hold.memberId === memberId) ||
        (item.setAsideHold && item.setAsideHold.memberId === memberId);
      if (alreadyHeld) return 200;

      item.queue.push({
        id: nextHoldId++,
        itemId,
        memberId,
        position: item.queue.length + 1,
        createdAt: clock.now(),
        status: 'queued'
      });
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (item.status === 'set aside' && now >= item.setAsideExpiresAt) {
          advanceQueue(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.status === 'set aside' ? item.setAsideFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? item.queue.map(hold => hold.memberId) : [];
    }
  };
}
