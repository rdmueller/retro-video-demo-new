export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const id of ['saw', 'drill']) {
    items.set(id, {
      status: 'available',
      loanedTo: null,
      waiting: [],
      ready: null,
    });
  }

  function pickupDeadline(nowMs) {
    const d = new Date(nowMs);
    return Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + 3,
      23,
      59,
      59,
      999
    );
  }

  function refresh(item, nowMs) {
    while (
      item.status === 'set aside' &&
      item.ready &&
      nowMs > item.ready.pickupUntil
    ) {
      const expiryMoment = item.ready.pickupUntil + 1;
      item.ready = null;

      if (item.waiting.length > 0) {
        const nextMember = item.waiting.shift();
        item.ready = {
          memberId: nextMember,
          pickupUntil: pickupDeadline(expiryMoment),
        };
        item.status = 'set aside';
        item.loanedTo = null;
      } else {
        item.status = 'available';
        item.loanedTo = null;
        break;
      }
    }
  }

  function hasActiveHold(item, memberId) {
    return (
      (item.ready !== null && item.ready.memberId === memberId) ||
      item.waiting.includes(memberId)
    );
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      refresh(item, clock.now());

      if (item.status === 'available') {
        item.status = 'lent';
        item.loanedTo = memberId;
        item.ready = null;
        return true;
      }

      if (item.status === 'set aside') {
        if (item.ready && item.ready.memberId === memberId) {
          item.ready = null;
          item.status = 'lent';
          item.loanedTo = memberId;
          return true;
        }
        return false;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;
      if (item.status !== 'lent') return;

      item.loanedTo = null;

      if (item.waiting.length > 0) {
        const nextMember = item.waiting.shift();
        item.ready = {
          memberId: nextMember,
          pickupUntil: pickupDeadline(clock.now()),
        };
        item.status = 'set aside';
      } else {
        item.ready = null;
        item.status = 'available';
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      refresh(item, clock.now());

      if (item.status === 'available') return 409;
      if (item.status === 'lent' && item.loanedTo === memberId) return 409;
      if (hasActiveHold(item, memberId)) return 409;

      item.waiting.push(memberId);
      return 201;
    },

    tick() {
      const nowMs = clock.now();
      for (const item of items.values()) {
        refresh(item, nowMs);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return undefined;
      refresh(item, clock.now());
      return item.status;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      refresh(item, clock.now());
      return item.status === 'set aside' && item.ready
        ? item.ready.memberId
        : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      refresh(item, clock.now());
      return item.waiting.slice();
    },
  };
}
