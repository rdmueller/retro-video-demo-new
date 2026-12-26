const DAY_MS = 24 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEM_IDS = ['saw', 'drill'];

function startOfUtcDay(ms) {
  return Math.floor(ms / DAY_MS) * DAY_MS;
}

function expiryForReadyAt(ms) {
  return startOfUtcDay(ms) + 4 * DAY_MS;
}

export function create(clock) {
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      ready: null,
      waiting: []
    });
  }

  function promoteNext(item, readyAt) {
    if (item.waiting.length === 0) {
      item.state = 'available';
      item.borrower = null;
      item.ready = null;
      return;
    }

    const memberId = item.waiting.shift();
    item.state = 'set aside';
    item.borrower = null;
    item.ready = {
      memberId,
      expiresAt: expiryForReadyAt(readyAt)
    };
  }

  function processDue() {
    const now = clock.now();

    for (const item of items.values()) {
      while (
        item.state === 'set aside' &&
        item.ready !== null &&
        item.ready.expiresAt <= now
      ) {
        const expiredAt = item.ready.expiresAt;
        item.ready = null;
        promoteNext(item, expiredAt);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      processDue();

      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) {
        return false;
      }

      if (item.state === 'lent') {
        return false;
      }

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
      }

      return false;
    },

    giveBack(itemId) {
      processDue();

      const item = items.get(itemId);
      if (!item || item.state !== 'lent') {
        return;
      }

      item.borrower = null;
      promoteNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      processDue();

      if (!MEMBERS.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);
      if (!item) {
        return 404;
      }

      if (item.state === 'available') {
        return 409;
      }

      if (item.state === 'lent' && item.borrower === memberId) {
        return 409;
      }

      if (item.ready !== null && item.ready.memberId === memberId) {
        return 409;
      }

      if (item.waiting.includes(memberId)) {
        return 409;
      }

      item.waiting.push(memberId);
      return 201;
    },

    tick() {
      processDue();
    },

    status(itemId) {
      processDue();

      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      processDue();

      const item = items.get(itemId);
      if (
        item &&
        item.state === 'set aside' &&
        item.ready !== null
      ) {
        return item.ready.memberId;
      }

      return null;
    },

    waiting(itemId) {
      processDue();

      const item = items.get(itemId);
      return item ? item.waiting.slice() : [];
    }
  };
}
