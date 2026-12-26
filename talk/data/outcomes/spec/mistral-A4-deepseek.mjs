export function create(clock) {
  const RESERVATION_WINDOW = 72 * 60 * 60 * 1000;
  const MAX_HOLDS = 10;

  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  const items = new Map([
    ['saw', { status: 'available', loanedTo: null, holds: [] }],
    ['drill', { status: 'available', loanedTo: null, holds: [] }],
  ]);

  let nextHoldId = 1;
  let nextSequence = 1;

  function currentTime() {
    const value = clock && typeof clock.now === 'function' ? clock.now() : Date.now();
    return Number.isFinite(value) ? value : Date.now();
  }

  function getItem(itemId) {
    return items.get(itemId) || null;
  }

  function isActiveHold(hold) {
    return hold.status === 'QUEUED' || hold.status === 'RESERVED';
  }

  function activeHolds(item) {
    return item.holds.filter(isActiveHold);
  }

  function queuedHolds(item) {
    return item.holds
      .filter((hold) => hold.status === 'QUEUED')
      .sort((a, b) => (a.createdAt - b.createdAt) || (a.sequence - b.sequence));
  }

  function currentReservedHold(item) {
    return item.holds.find((hold) => hold.status === 'RESERVED') || null;
  }

  function processDueAt(time) {
    for (const item of items.values()) {
      if (item.status !== 'set aside') {
        continue;
      }

      while (item.status === 'set aside') {
        const reserved = currentReservedHold(item);

        if (!reserved) {
          const next = queuedHolds(item)[0];
          if (next) {
            next.status = 'RESERVED';
            next.reservedUntil = time + RESERVATION_WINDOW;
          } else {
            item.status = 'available';
          }
          break;
        }

        if (reserved.reservedUntil > time) {
          break;
        }

        const expiryTime = reserved.reservedUntil;
        reserved.status = 'EXPIRED';
        reserved.reservedUntil = null;

        const next = queuedHolds(item)[0];
        if (!next) {
          item.status = 'available';
          break;
        }

        next.status = 'RESERVED';
        next.reservedUntil = expiryTime + RESERVATION_WINDOW;
      }
    }
  }

  return {
    lend(itemId, memberId) {
      const time = currentTime();
      processDueAt(time);

      const item = getItem(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.status === 'lent') {
        return false;
      }

      if (item.status === 'available') {
        item.status = 'lent';
        item.loanedTo = memberId;
        return true;
      }

      if (item.status === 'set aside') {
        const reserved = currentReservedHold(item);
        if (!reserved || reserved.memberId !== memberId) {
          return false;
        }

        reserved.status = 'FULFILLED';
        reserved.reservedUntil = null;
        item.status = 'lent';
        item.loanedTo = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const time = currentTime();
      processDueAt(time);

      const item = getItem(itemId);
      if (!item || item.status !== 'lent') {
        return;
      }

      item.loanedTo = null;

      const next = queuedHolds(item)[0];
      if (next) {
        next.status = 'RESERVED';
        next.reservedUntil = time + RESERVATION_WINDOW;
        item.status = 'set aside';
      } else {
        item.status = 'available';
      }
    },

    placeHold(memberId, itemId) {
      const time = currentTime();
      processDueAt(time);

      const item = getItem(itemId);
      if (!item) {
        return 404;
      }

      if (!members.has(memberId)) {
        return 404;
      }

      if (item.status !== 'lent') {
        return 409;
      }

      const active = activeHolds(item);

      if (active.some((hold) => hold.memberId === memberId)) {
        return 409;
      }

      if (active.length >= MAX_HOLDS) {
        return 422;
      }

      item.holds.push({
        holdId: `h${nextHoldId++}`,
        memberId,
        status: 'QUEUED',
        createdAt: time,
        reservedUntil: null,
        sequence: nextSequence++,
      });

      return 201;
    },

    tick() {
      processDueAt(currentTime());
    },

    status(itemId) {
      processDueAt(currentTime());
      const item = getItem(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      processDueAt(currentTime());
      const item = getItem(itemId);

      if (!item || item.status !== 'set aside') {
        return null;
      }

      const reserved = currentReservedHold(item);
      return reserved ? reserved.memberId : null;
    },

    waiting(itemId) {
      processDueAt(currentTime());
      const item = getItem(itemId);

      if (!item) {
        return [];
      }

      return queuedHolds(item).map((hold) => hold.memberId);
    },
  };
}
