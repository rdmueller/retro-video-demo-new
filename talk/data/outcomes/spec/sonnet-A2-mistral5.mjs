export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  function newItem() {
    return { state: 'available', borrower: null, holds: [] };
  }

  items.set('saw', newItem());
  items.set('drill', newItem());

  let nextHoldId = 1;

  function isActive(hold) {
    return hold.status === 'waiting' || hold.status === 'ready';
  }

  function readyHold(item) {
    return item.holds.find((hold) => hold.status === 'ready') || null;
  }

  function compareHolds(a, b) {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt - b.createdAt;
    }
    return a.sequence - b.sequence;
  }

  function waitingHolds(item) {
    return item.holds
      .filter((hold) => hold.status === 'waiting')
      .sort(compareHolds);
  }

  function pickupDeadline(now) {
    const date = new Date(now);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 4);
    return date.getTime();
  }

  function advance(item, now) {
    item.borrower = null;
    const next = waitingHolds(item)[0];

    if (!next) {
      item.state = 'available';
      return;
    }

    next.status = 'ready';
    next.expiresAt = pickupDeadline(now);
    item.state = 'set_aside';
  }

  function expireItem(item, now) {
    const hold = readyHold(item);
    if (!hold || hold.expiresAt === null || !(now >= hold.expiresAt)) {
      return;
    }

    hold.status = 'expired';
    if (item.state === 'set_aside') {
      advance(item, now);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      const now = clock.now();
      expireItem(item, now);

      if (item.state === 'set_aside') {
        const hold = readyHold(item);
        if (!hold || hold.memberId !== memberId) {
          return false;
        }

        hold.status = 'fulfilled';
        item.state = 'on_loan';
        item.borrower = memberId;
        return true;
      }

      if (item.state !== 'available') {
        return false;
      }

      item.state = 'on_loan';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return;
      }

      const now = clock.now();
      expireItem(item, now);

      if (item.state !== 'on_loan') {
        return;
      }

      advance(item, now);
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      const now = clock.now();
      expireItem(item, now);

      const existing = item.holds.find(
        (hold) => hold.memberId === memberId && isActive(hold)
      );
      if (existing) {
        return 200;
      }

      if (item.borrower === memberId) {
        return 409;
      }
      if (item.state === 'available' || item.state === 'unavailable') {
        return 409;
      }
      if (item.state !== 'on_loan' && item.state !== 'set_aside') {
        return 409;
      }

      const sequence = nextHoldId++;
      item.holds.push({
        id: `h_${sequence}`,
        sequence,
        itemId,
        memberId,
        status: 'waiting',
        createdAt: now,
        expiresAt: null
      });

      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        expireItem(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return null;
      }
      if (item.state === 'on_loan') {
        return 'lent';
      }
      if (item.state === 'set_aside') {
        return 'set aside';
      }
      if (item.state === 'available') {
        return 'available';
      }
      return null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set_aside') {
        return null;
      }
      const hold = readyHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }
      return waitingHolds(item).map((hold) => hold.memberId);
    }
  };
}
