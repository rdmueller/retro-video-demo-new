const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  function makeItem() {
    return {
      status: 'available',
      setAsideFor: null,
      setAsideExpiresAt: null,
      holds: []
    };
  }

  items.set('saw', makeItem());
  items.set('drill', makeItem());

  let nextHoldId = 1;

  function removeHold(item, hold) {
    const index = item.holds.indexOf(hold);
    if (index !== -1) {
      item.holds.splice(index, 1);
    }
  }

  function firstQueuedHold(item) {
    return item.holds.find((hold) => hold.status === 'queued') || null;
  }

  function expireDueSetAsides(item, now) {
    while (
      item.status === 'set aside' &&
      item.setAsideExpiresAt !== null &&
      item.setAsideExpiresAt <= now
    ) {
      const expiredAt = item.setAsideExpiresAt;

      const current = item.holds.find((hold) => hold.status === 'setAside') || null;
      if (current) {
        removeHold(item, current);
      }

      item.setAsideFor = null;
      item.setAsideExpiresAt = null;

      const next = firstQueuedHold(item);
      if (!next) {
        item.status = 'available';
        break;
      }

      next.status = 'setAside';
      item.status = 'set aside';
      item.setAsideFor = next.memberId;
      item.setAsideExpiresAt = expiredAt + THREE_DAYS_MS;
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.status === 'available') {
        item.status = 'lent';
        item.setAsideFor = null;
        item.setAsideExpiresAt = null;
        return true;
      }

      if (item.status === 'set aside') {
        if (item.setAsideFor !== memberId) {
          return false;
        }

        const now = clock.now();
        if (
          item.setAsideExpiresAt === null ||
          now >= item.setAsideExpiresAt
        ) {
          return false;
        }

        const hold = item.holds.find(
          (candidate) =>
            candidate.status === 'setAside' &&
            candidate.memberId === memberId
        ) || null;

        if (hold) {
          removeHold(item, hold);
        }

        item.status = 'lent';
        item.setAsideFor = null;
        item.setAsideExpiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') {
        return;
      }

      const now = clock.now();
      const next = firstQueuedHold(item);

      if (next) {
        next.status = 'setAside';
        item.status = 'set aside';
        item.setAsideFor = next.memberId;
        item.setAsideExpiresAt = now + THREE_DAYS_MS;
      } else {
        item.status = 'available';
        item.setAsideFor = null;
        item.setAsideExpiresAt = null;
      }
    },

    placeHold(memberId, itemId) {
      if (typeof memberId !== 'string' || memberId.length === 0) {
        return 400;
      }

      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      if (item.status !== 'lent') {
        return 409;
      }

      const existing = item.holds.find(
        (hold) =>
          hold.memberId === memberId &&
          (hold.status === 'queued' || hold.status === 'setAside')
      );

      if (existing) {
        return 200;
      }

      item.holds.push({
        id: nextHoldId++,
        memberId,
        status: 'queued',
        createdAt: clock.now()
      });

      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (item.status === 'set aside' && item.setAsideExpiresAt !== null) {
          expireDueSetAsides(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') {
        return null;
      }
      return item.setAsideFor;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) {
        return [];
      }

      return item.holds
        .filter((hold) => hold.status === 'queued')
        .map((hold) => hold.memberId);
    }
  };
}
