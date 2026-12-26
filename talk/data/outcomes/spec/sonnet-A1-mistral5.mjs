export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const suspended = new Set();
  const items = new Map();

  for (const id of ['saw', 'drill']) {
    items.set(id, { id, loanTo: null, holds: [] });
  }

  let lastHoldId = 0;

  const isActive = hold => hold.status === 'waiting' || hold.status === 'ready';

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'ready') || null;
  }

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort((a, b) =>
        a.createdAt - b.createdAt || a.idNumber - b.idNumber
      );
  }

  function pickupDeadline(readyAt) {
    const date = new Date(readyAt);
    date.setUTCHours(23, 59, 59, 0);
    date.setUTCDate(date.getUTCDate() + 3);
    return date.getTime();
  }

  function eligible(item, memberId) {
    return members.has(memberId) &&
      !suspended.has(memberId) &&
      item.loanTo !== memberId;
  }

  function promote(item, at) {
    if (item.loanTo !== null || readyHold(item)) return;

    let next = null;

    for (const hold of waitingHolds(item)) {
      if (eligible(item, hold.memberId)) {
        if (next === null) next = hold;
      } else {
        hold.status = 'cancelled';
        hold.closedAt = at;
        hold.cancelReason = 'ineligible';
      }
    }

    if (next === null) return;

    next.status = 'ready';
    next.readyAt = at;
    next.expiresAt = pickupDeadline(at);
    delete next.closedAt;
    delete next.cancelReason;
  }

  function expireDue(at) {
    for (const item of items.values()) {
      let hold = readyHold(item);

      while (hold && hold.expiresAt <= at) {
        hold.status = 'expired';
        hold.closedAt = at;
        promote(item, at);
        hold = readyHold(item);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId) || item.loanTo !== null) {
        return false;
      }

      const hold = readyHold(item);

      if (hold) {
        const at = clock.now();

        // Checkout independently enforces the deadline in case tick is late.
        if (hold.memberId !== memberId || at >= hold.expiresAt) {
          return false;
        }

        hold.status = 'collected';
        hold.closedAt = at;
        item.loanTo = memberId;
        return true;
      }

      // An available item cannot bypass an existing queue.
      if (item.holds.some(isActive)) return false;

      item.loanTo = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.loanTo === null) return;

      const at = clock.now();
      item.loanTo = null;
      promote(item, at);
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return 404;
      if (suspended.has(memberId)) return 403;

      if (item.loanTo === memberId) return 409;

      if (item.holds.some(hold =>
        isActive(hold) && hold.memberId === memberId
      )) {
        return 409;
      }

      if (item.loanTo === null && !item.holds.some(isActive)) {
        return 409;
      }

      const idNumber = ++lastHoldId;
      item.holds.push({
        id: `h_${idNumber}`,
        idNumber,
        itemId,
        memberId,
        status: 'waiting',
        createdAt: clock.now()
      });

      return 201;
    },

    tick() {
      expireDue(clock.now());
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      if (item.loanTo !== null) return 'lent';
      return readyHold(item) ? 'set aside' : 'available';
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.loanTo !== null) return null;
      const hold = readyHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return waitingHolds(item).map(hold => hold.memberId);
    }
  };
}
