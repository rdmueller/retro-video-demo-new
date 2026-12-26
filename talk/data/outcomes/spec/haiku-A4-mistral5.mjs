const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { status: 'ON_SHELF', loanMemberId: null, holds: [] }],
    ['drill', { status: 'ON_SHELF', loanMemberId: null, holds: [] }]
  ]);

  let holdSequence = 0;

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'READY') || null;
  }

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'WAITING')
      .sort((a, b) => a.sequence - b.sequence);
  }

  function passToNext(item, now) {
    const next = waitingHolds(item)[0];
    item.loanMemberId = null;

    if (next) {
      next.status = 'READY';
      next.pickupDeadline = now + PICKUP_WINDOW_MS;
      item.status = 'ON_HOLD';
    } else {
      item.status = 'ON_SHELF';
    }
  }

  function expire(item, now) {
    const hold = readyHold(item);
    if (
      item.status !== 'ON_HOLD' ||
      !hold ||
      now <= hold.pickupDeadline
    ) {
      return;
    }

    hold.status = 'EXPIRED';
    passToNext(item, now);
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item) return false;

      const now = clock.now();
      const wasOnHold = item.status === 'ON_HOLD';
      const previousReady = wasOnHold ? readyHold(item) : null;
      const lateCollection = Boolean(
        previousReady &&
        previousReady.memberId === memberId &&
        now > previousReady.pickupDeadline
      );

      expire(item, now);

      if (!members.has(memberId) || lateCollection) return false;

      if (item.status === 'ON_HOLD') {
        const hold = readyHold(item);
        if (
          !hold ||
          hold.memberId !== memberId ||
          now > hold.pickupDeadline
        ) {
          return false;
        }

        hold.status = 'COLLECTED';
        item.status = 'ON_LOAN';
        item.loanMemberId = memberId;
        return true;
      }

      if (item.status !== 'ON_SHELF') return false;

      item.status = 'ON_LOAN';
      item.loanMemberId = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;

      const now = clock.now();
      expire(item, now);

      if (item.status !== 'ON_LOAN') return;

      item.loanMemberId = null;
      passToNext(item, now);
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;

      const now = clock.now();
      expire(item, now);

      if (!members.has(memberId)) return 404;

      const hasLoan = item.loanMemberId === memberId;
      const hasActiveHold = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'WAITING' || hold.status === 'READY')
      );

      if (hasLoan || hasActiveHold) return 409;
      if (item.status === 'ON_SHELF') return 409;
      if (item.status !== 'ON_LOAN' && item.status !== 'ON_HOLD') return 409;

      const sequence = ++holdSequence;
      item.holds.push({
        id: `hold-${sequence}`,
        itemId,
        memberId,
        status: 'WAITING',
        createdAt: now,
        pickupDeadline: null,
        sequence
      });

      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        expire(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      expire(item, clock.now());

      if (item.status === 'ON_SHELF') return 'available';
      if (item.status === 'ON_LOAN') return 'lent';
      if (item.status === 'ON_HOLD') return 'set aside';
      return null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      expire(item, clock.now());

      if (item.status !== 'ON_HOLD') return null;
      const hold = readyHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      expire(item, clock.now());
      return waitingHolds(item).map(hold => hold.memberId);
    }
  };
}
