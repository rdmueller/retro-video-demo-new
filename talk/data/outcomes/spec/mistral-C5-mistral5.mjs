const SET_ASIDE_DURATION = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      id: itemId,
      state: 'available',
      holds: [],
      reservedFor: null,
      expiresAt: null,
      loan: null
    });
  }

  let nextHoldId = 1;
  let nextLoanId = 1;

  function reserveHead(item, now) {
    item.state = 'set aside';
    item.reservedFor = item.holds[0].memberId;
    item.expiresAt = now + SET_ASIDE_DURATION;
  }

  function createLoan(item, memberId, now) {
    item.state = 'lent';
    item.reservedFor = null;
    item.expiresAt = null;
    item.loan = {
      loanId: nextLoanId++,
      itemId: item.id,
      memberId,
      loanedAt: now,
      dueAt: null
    };
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        createLoan(item, memberId, clock.now());
        return true;
      }

      if (item.state !== 'set aside' || item.reservedFor !== memberId) {
        return false;
      }

      const now = clock.now();
      if (now >= item.expiresAt) return false;
      if (item.holds.length === 0 || item.holds[0].memberId !== memberId) {
        return false;
      }

      const hold = item.holds.shift();
      hold.status = 'fulfilled';
      createLoan(item, memberId, now);
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return false;

      item.loan = null;
      item.reservedFor = null;
      item.expiresAt = null;

      if (item.holds.length === 0) {
        item.state = 'available';
      } else {
        reserveHead(item, clock.now());
      }

      return true;
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 401;

      if (item.state !== 'lent' && item.state !== 'set aside') return 409;

      if (item.holds.some((hold) => hold.memberId === memberId)) return 409;

      item.holds.push({
        holdId: nextHoldId++,
        itemId,
        memberId,
        createdAt: clock.now(),
        status: 'active'
      });

      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        if (item.state !== 'set aside' || now < item.expiresAt) continue;

        const expiredHold = item.holds.shift();
        if (expiredHold) expiredHold.status = 'expired';

        item.reservedFor = null;
        item.expiresAt = null;

        if (item.holds.length === 0) {
          item.state = 'available';
          item.loan = null;
        } else {
          reserveHead(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      const holds = item.state === 'set aside' ? item.holds.slice(1) : item.holds;
      return holds.map((hold) => hold.memberId);
    }
  };
}
