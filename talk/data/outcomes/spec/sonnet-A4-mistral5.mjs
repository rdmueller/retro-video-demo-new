function pickupDeadlineAfter(now) {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + 3);
  date.setUTCHours(23, 59, 59, 0);
  return date.getTime();
}

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'AVAILABLE',
      borrower: null,
      holds: [],
      ready: null
    });
  }

  let nextHoldNumber = 1;

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'WAITING')
      .sort((a, b) =>
        a.createdAt - b.createdAt || a.sequence - b.sequence
      );
  }

  function promoteNext(item, now) {
    item.ready = null;

    const next = waitingHolds(item).find(hold => members.has(hold.memberId));

    if (!next) {
      item.state = 'AVAILABLE';
      item.borrower = null;
      return;
    }

    next.status = 'READY';
    next.pickupDeadline = pickupDeadlineAfter(now);
    item.ready = next;
    item.state = 'SET_ASIDE';
    item.borrower = null;
  }

  function expireDue(item, now) {
    const hold = item.ready;

    if (!hold || hold.status !== 'READY') {
      return;
    }

    if (!(now >= hold.pickupDeadline)) {
      return;
    }

    hold.status = 'EXPIRED';
    hold.pickupDeadline = null;
    item.ready = null;

    if (item.state === 'SET_ASIDE') {
      promoteNext(item, now);
    }
  }

  function advance() {
    const now = clock.now();

    for (const item of items.values()) {
      expireDue(item, now);
    }

    return now;
  }

  return {
    lend(itemId, memberId) {
      advance();

      const item = items.get(itemId);

      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.state === 'AVAILABLE') {
        item.state = 'LENT';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'SET_ASIDE') {
        const hold = item.ready;

        if (
          !hold ||
          hold.status !== 'READY' ||
          hold.memberId !== memberId
        ) {
          return false;
        }

        hold.status = 'FULFILLED';
        hold.pickupDeadline = null;
        item.ready = null;
        item.state = 'LENT';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const now = advance();
      const item = items.get(itemId);

      if (!item || item.state !== 'LENT') {
        return;
      }

      item.borrower = null;
      item.state = 'AVAILABLE';
      promoteNext(item, now);
    },

    placeHold(memberId, itemId) {
      const now = advance();

      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);

      if (!item) {
        return 404;
      }

      if (item.state !== 'LENT' && item.state !== 'SET_ASIDE') {
        return 409;
      }

      if (item.borrower === memberId) {
        return 409;
      }

      const alreadyHolds = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'WAITING' || hold.status === 'READY')
      );

      if (alreadyHolds) {
        return 409;
      }

      const sequence = nextHoldNumber++;

      item.holds.push({
        id: `h_${sequence}`,
        sequence,
        memberId,
        itemId,
        status: 'WAITING',
        createdAt: now,
        pickupDeadline: null
      });

      return 201;
    },

    tick() {
      advance();
    },

    status(itemId) {
      advance();

      const item = items.get(itemId);

      if (!item) {
        return null;
      }

      if (item.state === 'AVAILABLE') {
        return 'available';
      }

      if (item.state === 'LENT') {
        return 'lent';
      }

      if (item.state === 'SET_ASIDE') {
        return 'set aside';
      }

      return null;
    },

    heldFor(itemId) {
      advance();

      const item = items.get(itemId);

      if (
        !item ||
        item.state !== 'SET_ASIDE' ||
        !item.ready ||
        item.ready.status !== 'READY'
      ) {
        return null;
      }

      return item.ready.memberId;
    },

    waiting(itemId) {
      advance();

      const item = items.get(itemId);

      if (!item) {
        return [];
      }

      return waitingHolds(item).map(hold => hold.memberId);
    }
  };
}
