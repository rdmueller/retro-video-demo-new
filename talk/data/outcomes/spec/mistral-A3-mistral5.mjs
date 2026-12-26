const RESERVATION_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

function newItem() {
  return {
    state: 'available',
    borrower: null,
    reservedFor: null,
    expiresAt: null,
    queue: []
  };
}

export function create(clock) {
  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function reserveNext(item, now) {
    item.borrower = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      item.reservedFor = null;
      item.expiresAt = null;
      return;
    }

    item.state = 'set aside';
    item.reservedFor = item.queue.shift();
    item.expiresAt = now + RESERVATION_MS;
  }

  function expireDue(now) {
    for (const item of items.values()) {
      if (
        item.state === 'set aside' &&
        item.expiresAt !== null &&
        item.expiresAt < now
      ) {
        reserveNext(item, now);
      }
    }
  }

  function hasActiveHold(item, memberId) {
    return (
      (item.reservedFor !== null && item.reservedFor === memberId) ||
      item.queue.includes(memberId)
    );
  }

  function activeHoldCount(item) {
    return item.queue.length + (item.reservedFor === null ? 0 : 1);
  }

  return {
    lend(itemId, memberId) {
      const now = clock.now();
      expireDue(now);

      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set aside' && item.reservedFor === memberId) {
        item.state = 'lent';
        item.borrower = memberId;
        item.reservedFor = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const now = clock.now();
      expireDue(now);

      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      reserveNext(item, now);
    },

    placeHold(memberId, itemId) {
      const now = clock.now();
      expireDue(now);

      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 422;
      if (hasActiveHold(item, memberId)) return 409;

      if (item.state !== 'lent' || item.borrower === memberId) return 422;
      if (activeHoldCount(item) >= 10) return 422;

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      expireDue(clock.now());
    },

    status(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      return item ? item.reservedFor : null;
    },

    waiting(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      return item ? item.queue.slice() : [];
    }
  };
}
