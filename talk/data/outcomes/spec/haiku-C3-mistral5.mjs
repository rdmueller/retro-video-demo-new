export function create(clock) {
  const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldId = 1;

  function makeItem() {
    return {
      state: 'available',
      loanedTo: null,
      holds: [],
      queue: [],
      setAsideFor: null,
      setAsideAt: null,
      pickupDeadline: null
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);

  function clearSetAside(item) {
    item.setAsideFor = null;
    item.setAsideAt = null;
    item.pickupDeadline = null;
  }

  function passOn(item, now) {
    clearSetAside(item);
    item.loanedTo = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    const hold = item.queue[0];
    hold.status = 'SET_ASIDE';
    hold.setAsideAt = now;
    hold.pickupDeadline = now + PICKUP_WINDOW_MS;

    item.state = 'set aside';
    item.setAsideFor = hold.memberId;
    item.setAsideAt = now;
    item.pickupDeadline = hold.pickupDeadline;
  }

  function expireIfDue(item, now) {
    if (item.state !== 'set aside' || now < item.pickupDeadline) {
      return;
    }

    const hold = item.queue.shift();
    hold.status = 'EXPIRED';
    passOn(item, now);
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.state === 'available') {
        item.state = 'lent';
        item.loanedTo = memberId;
        return true;
      }

      if (item.state !== 'set aside' || item.setAsideFor !== memberId) {
        return false;
      }

      if (clock.now() >= item.pickupDeadline) {
        return false;
      }

      const hold = item.queue.shift();
      hold.status = 'FULFILLED';
      clearSetAside(item);
      item.state = 'lent';
      item.loanedTo = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') {
        return;
      }

      passOn(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      if (item.state === 'available') {
        return 422;
      }

      if (item.queue.some(hold => hold.memberId === memberId)) {
        return 409;
      }

      const hold = {
        holdId: `hold-${nextHoldId++}`,
        itemId,
        memberId,
        status: 'QUEUED',
        enqueuedAt: clock.now(),
        setAsideAt: null,
        pickupDeadline: null
      };

      item.holds.push(hold);
      item.queue.push(hold);
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        expireIfDue(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item ? item.setAsideFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      const firstWaiting = item.state === 'set aside' ? 1 : 0;
      return item.queue.slice(firstWaiting).map(hold => hold.memberId);
    }
  };
}
