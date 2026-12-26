const DAY_MS = 24 * 60 * 60 * 1000;
const PICKUP_WINDOW_MS = 3 * DAY_MS;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldNumber = 1;

  function makeItem() {
    return {
      status: 'available',
      holder: null,
      queue: [],
      setAsideHold: null,
      windowEnd: null,
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()],
  ]);

  function hasActiveHold(item, memberId) {
    if (item.setAsideHold && item.setAsideHold.memberId === memberId) {
      return true;
    }
    return item.queue.some((hold) => hold.memberId === memberId);
  }

  function processDue(now) {
    for (const item of items.values()) {
      while (
        item.status === 'set aside' &&
        item.windowEnd !== null &&
        now >= item.windowEnd
      ) {
        const expiredAt = item.windowEnd;
        item.setAsideHold = null;

        if (item.queue.length > 0) {
          item.setAsideHold = item.queue.shift();
          item.windowEnd = expiredAt + PICKUP_WINDOW_MS;
        } else {
          item.status = 'available';
          item.windowEnd = null;
          break;
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      if (!members.has(memberId)) return false;

      const item = items.get(itemId);
      if (!item) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.holder = memberId;
        return true;
      }

      if (
        item.status === 'set aside' &&
        item.setAsideHold &&
        item.setAsideHold.memberId === memberId
      ) {
        item.setAsideHold = null;
        item.windowEnd = null;
        item.status = 'lent';
        item.holder = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.holder = null;

      if (item.queue.length > 0) {
        item.setAsideHold = item.queue.shift();
        item.status = 'set aside';
        item.windowEnd = clock.now() + PICKUP_WINDOW_MS;
      } else {
        item.status = 'available';
        item.setAsideHold = null;
        item.windowEnd = null;
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      if (item.status === 'available') return 409;
      if (hasActiveHold(item, memberId)) return 409;

      item.queue.push({
        id: `hold-${nextHoldNumber++}`,
        memberId,
        placedAt: clock.now(),
      });

      return 201;
    },

    tick() {
      processDue(clock.now());
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : undefined;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside' || !item.setAsideHold) {
        return null;
      }
      return item.setAsideHold.memberId;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.map((hold) => hold.memberId);
    },
  };
}
