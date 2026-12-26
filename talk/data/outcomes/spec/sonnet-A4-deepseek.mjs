const DAY_MS = 24 * 60 * 60 * 1000;
const END_OF_DAY_MS = (23 * 60 * 60 + 59 * 60 + 59) * 1000;

function pickupDeadline(promotedAt) {
  const startOfDay = Math.floor(promotedAt / DAY_MS) * DAY_MS;
  return startOfDay + 3 * DAY_MS + END_OF_DAY_MS;
}

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const suspended = new Set();

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()],
  ]);

  let nextHoldId = 1;

  function makeItem() {
    return {
      state: 'available',
      borrower: null,
      ready: null,
      waiting: [],
    };
  }

  function isEligible(memberId) {
    return members.has(memberId) && !suspended.has(memberId);
  }

  function compareHolds(a, b) {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.id - b.id;
  }

  function insertWaiting(item, hold) {
    let index = 0;
    while (
      index < item.waiting.length &&
      compareHolds(item.waiting[index], hold) <= 0
    ) {
      index += 1;
    }
    item.waiting.splice(index, 0, hold);
  }

  function promoteNext(item, now) {
    const index = item.waiting.findIndex((hold) =>
      isEligible(hold.memberId)
    );

    if (index === -1) {
      item.state = 'available';
      item.borrower = null;
      item.ready = null;
      return;
    }

    const [hold] = item.waiting.splice(index, 1);
    item.state = 'set aside';
    item.borrower = null;
    item.ready = {
      id: hold.id,
      memberId: hold.memberId,
      createdAt: hold.createdAt,
      deadline: pickupDeadline(now),
    };
  }

  function processDue(now) {
    for (const item of items.values()) {
      while (item.ready !== null && now >= item.ready.deadline) {
        item.ready = null;
        promoteNext(item, now);
      }
    }
  }

  function hasActiveHold(item, memberId) {
    if (item.ready !== null && item.ready.memberId === memberId) {
      return true;
    }
    return item.waiting.some((hold) => hold.memberId === memberId);
  }

  return {
    lend(itemId, memberId) {
      const now = clock.now();
      processDue(now);

      const item = items.get(itemId);
      if (!item || !isEligible(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        item.ready = null;
        return true;
      }

      if (item.state === 'set aside') {
        if (item.ready !== null && item.ready.memberId === memberId) {
          item.ready = null;
          item.state = 'lent';
          item.borrower = memberId;
          return true;
        }
        return false;
      }

      return false;
    },

    giveBack(itemId) {
      const now = clock.now();
      processDue(now);

      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      item.borrower = null;
      promoteNext(item, now);
    },

    placeHold(memberId, itemId) {
      const now = clock.now();
      processDue(now);

      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      if (item.state !== 'lent' && item.state !== 'set aside') {
        return 409;
      }

      if (item.state === 'lent' && item.borrower === memberId) {
        return 409;
      }

      if (!isEligible(memberId)) return 403;

      if (hasActiveHold(item, memberId)) {
        return 409;
      }

      insertWaiting(item, {
        id: nextHoldId,
        memberId,
        createdAt: now,
      });
      nextHoldId += 1;

      return 201;
    },

    tick() {
      processDue(clock.now());
    },

    status(itemId) {
      processDue(clock.now());
      const item = items.get(itemId);
      if (!item) return null;
      return item.state;
    },

    heldFor(itemId) {
      processDue(clock.now());
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside' || item.ready === null) {
        return null;
      }
      return item.ready.memberId;
    },

    waiting(itemId) {
      processDue(clock.now());
      const item = items.get(itemId);
      if (!item) return [];
      return item.waiting.map((hold) => hold.memberId);
    },
  };
}
