export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();
  let nextHoldId = 1;

  for (const id of ['saw', 'drill']) {
    items.set(id, {
      id,
      state: 'available',
      borrower: null,
      holder: null,
      ready: null,
      holds: []
    });
  }

  function deadlineAfterThreeDays(now) {
    const date = new Date(now);
    date.setUTCDate(date.getUTCDate() + 3);
    date.setUTCHours(23, 59, 59, 0);
    return date.getTime();
  }

  function clearReservation(item) {
    item.holder = null;
    item.ready = null;
  }

  function makeAvailable(item) {
    item.state = 'available';
    item.borrower = null;
    clearReservation(item);
  }

  function setAside(item, hold, now) {
    hold.state = 'Ready';
    hold.deadline = deadlineAfterThreeDays(now);
    item.state = 'set aside';
    item.borrower = null;
    item.holder = hold.memberId;
    item.ready = hold;
  }

  function advanceQueue(item, now) {
    const next = item.holds.find(hold => hold.state === 'Waiting');
    if (next) {
      setAside(item, next, now);
    } else {
      makeAvailable(item);
    }
  }

  function expireIfDue(item, now) {
    if (item.state !== 'set aside' || !item.ready) {
      return false;
    }

    const hold = item.ready;
    if (!(hold.deadline < now)) {
      return false;
    }

    hold.state = 'Expired';
    clearReservation(item);
    advanceQueue(item, now);
    return true;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state !== 'set aside') {
        return false;
      }

      const now = clock.now();
      if (expireIfDue(item, now)) {
        return false;
      }

      const hold = item.ready;
      if (!hold || item.holder !== memberId || hold.memberId !== memberId) {
        return false;
      }

      hold.state = 'Fulfilled';
      item.state = 'lent';
      item.borrower = memberId;
      clearReservation(item);
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') {
        return;
      }

      item.borrower = null;
      advanceQueue(item, clock.now());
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
        return 409;
      }

      if (item.borrower === memberId) {
        return 409;
      }

      const alreadyActive = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.state === 'Waiting' || hold.state === 'Ready')
      );
      if (alreadyActive) {
        return 409;
      }

      item.holds.push({
        id: nextHoldId++,
        itemId,
        memberId,
        createdAt: clock.now(),
        state: 'Waiting',
        deadline: null
      });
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
      return item && item.state === 'set aside' ? item.holder : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }
      return item.holds
        .filter(hold => hold.state === 'Waiting')
        .map(hold => hold.memberId);
    }
  };
}
