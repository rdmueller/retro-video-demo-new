export function create(clock) {
  const AVAILABLE = 'available';
  const LENT = 'lent';
  const SET_ASIDE = 'set_aside';
  const UNAVAILABLE = 'unavailable';

  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, {
      id,
      state: AVAILABLE,
      borrower: null,
      readyHoldId: null,
      holds: []
    });
  }

  const members = new Map();
  for (const id of ['ann', 'ben', 'cem', 'dia']) {
    members.set(id, { id, active: true });
  }

  let nextSeq = 0;

  function computeDeadline(now) {
    const d = new Date(now);
    return Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + 3,
      23,
      59,
      59,
      0
    );
  }

  function compareHolds(a, b) {
    return a.createdAt - b.createdAt || a.seq - b.seq;
  }

  function firstWaiting(item) {
    let best = null;
    for (const hold of item.holds) {
      if (hold.status !== 'waiting') continue;
      if (!best || compareHolds(hold, best) < 0) best = hold;
    }
    return best;
  }

  function findReady(item) {
    if (item.readyHoldId != null) {
      for (const hold of item.holds) {
        if (hold.id === item.readyHoldId && hold.status === 'ready') {
          return hold;
        }
      }
    }
    for (const hold of item.holds) {
      if (hold.status === 'ready') return hold;
    }
    return null;
  }

  function promoteNext(item, now) {
    const next = firstWaiting(item);
    if (next) {
      next.status = 'ready';
      next.readyAt = now;
      next.pickupDeadline = computeDeadline(now);
      item.readyHoldId = next.id;
      item.state = SET_ASIDE;
      item.borrower = null;
    } else {
      item.readyHoldId = null;
      item.state = AVAILABLE;
      item.borrower = null;
    }
  }

  function expireReady(item, now, hold) {
    hold.status = 'expired';
    hold.closedAt = now;
    hold.closeReason = 'expired';
    item.readyHoldId = null;
    promoteNext(item, now);
  }

  function refreshItem(item, now) {
    if (!item || item.state !== SET_ASIDE) return;
    const hold = findReady(item);
    if (hold && hold.pickupDeadline != null && now > hold.pickupDeadline) {
      expireReady(item, now, hold);
    }
  }

  function activeHoldCount(memberId) {
    let count = 0;
    for (const item of items.values()) {
      for (const hold of item.holds) {
        if (
          hold.memberId === memberId &&
          (hold.status === 'waiting' || hold.status === 'ready')
        ) {
          count++;
        }
      }
    }
    return count;
  }

  function createHold(item, memberId, now) {
    nextSeq++;
    const hold = {
      id: 'h_' + nextSeq,
      seq: nextSeq,
      itemId: item.id,
      memberId,
      status: 'waiting',
      createdAt: now
    };
    item.holds.push(hold);
    return hold;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      const member = members.get(memberId);
      if (!item || !member || !member.active) return false;

      const now = clock.now();
      refreshItem(item, now);

      if (item.state === AVAILABLE) {
        item.state = LENT;
        item.borrower = memberId;
        item.readyHoldId = null;
        return true;
      }

      if (item.state === SET_ASIDE) {
        const hold = findReady(item);
        if (hold && hold.memberId === memberId) {
          hold.status = 'fulfilled';
          hold.closedAt = now;
          hold.closeReason = 'fulfilled';
          item.readyHoldId = null;
          item.state = LENT;
          item.borrower = memberId;
          return true;
        }
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;

      const now = clock.now();
      refreshItem(item, now);

      if (item.state !== LENT) return;

      item.borrower = null;
      promoteNext(item, now);
    },

    placeHold(memberId, itemId) {
      const member = members.get(memberId);
      if (!member) return 401;
      if (!member.active) return 403;

      const item = items.get(itemId);
      if (!item) return 404;

      const now = clock.now();
      refreshItem(item, now);

      if (item.state === AVAILABLE) return 409;
      if (item.state === UNAVAILABLE) return 409;

      if (item.state === LENT && item.borrower === memberId) return 409;

      for (const hold of item.holds) {
        if (
          hold.memberId === memberId &&
          (hold.status === 'waiting' || hold.status === 'ready')
        ) {
          return 409;
        }
      }

      if (item.state !== LENT && item.state !== SET_ASIDE) return 409;

      if (activeHoldCount(memberId) >= 5) return 409;

      createHold(item, memberId, now);
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        refreshItem(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      refreshItem(item, clock.now());

      return item.state === SET_ASIDE ? 'set aside' : item.state;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      refreshItem(item, clock.now());

      if (item.state !== SET_ASIDE) return null;

      const hold = findReady(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      refreshItem(item, clock.now());

      const list = [];
      for (const hold of item.holds) {
        if (hold.status === 'waiting') list.push(hold);
      }
      list.sort(compareHolds);
      return list.map((hold) => hold.memberId);
    }
  };
}
