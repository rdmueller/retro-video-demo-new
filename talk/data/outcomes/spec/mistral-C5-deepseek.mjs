export function create(clock) {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
  const ITEM_IDS = ['saw', 'drill'];

  const items = new Map();

  for (const id of ITEM_IDS) {
    items.set(id, {
      id,
      state: 'available',
      queue: [],
      reservedFor: null,
      expiresAt: null
    });
  }

  function now() {
    return clock.now();
  }

  function removeReservedHead(item) {
    if (!item.reservedFor) return;
    const index = item.queue.findIndex(hold => hold.memberId === item.reservedFor);
    if (index !== -1) {
      item.queue.splice(index, 1);
    } else if (item.queue.length > 0) {
      item.queue.shift();
    }
  }

  function processDueForItem(item, currentTime) {
    while (
      item.state === 'set aside' &&
      item.expiresAt !== null &&
      currentTime >= item.expiresAt
    ) {
      const dueAt = item.expiresAt;
      removeReservedHead(item);

      if (item.queue.length > 0) {
        item.reservedFor = item.queue[0].memberId;
        item.expiresAt = dueAt + THREE_DAYS;
      } else {
        item.state = 'available';
        item.reservedFor = null;
        item.expiresAt = null;
      }
    }
  }

  function processAllDue() {
    const currentTime = now();
    for (const item of items.values()) {
      processDueForItem(item, currentTime);
    }
  }

  function getItem(itemId) {
    return items.get(itemId);
  }

  function isMember(memberId) {
    return MEMBERS.has(memberId);
  }

  return {
    lend(itemId, memberId) {
      const item = getItem(itemId);
      if (!item || !isMember(memberId)) return false;

      processDueForItem(item, now());

      if (item.state === 'available') {
        item.state = 'lent';
        item.reservedFor = null;
        item.expiresAt = null;
        return true;
      }

      if (item.state === 'set aside' && item.reservedFor === memberId) {
        removeReservedHead(item);
        item.state = 'lent';
        item.reservedFor = null;
        item.expiresAt = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = getItem(itemId);
      if (!item) return;

      const currentTime = now();
      processDueForItem(item, currentTime);

      if (item.state !== 'lent') return;

      if (item.queue.length > 0) {
        item.state = 'set aside';
        item.reservedFor = item.queue[0].memberId;
        item.expiresAt = currentTime + THREE_DAYS;
      } else {
        item.state = 'available';
        item.reservedFor = null;
        item.expiresAt = null;
      }
    },

    placeHold(memberId, itemId) {
      const item = getItem(itemId);
      if (!item) return 404;
      if (!isMember(memberId)) return 401;

      const currentTime = now();
      processDueForItem(item, currentTime);

      if (item.state === 'available') return 409;
      if (item.queue.some(hold => hold.memberId === memberId)) return 409;

      item.queue.push({ memberId, createdAt: currentTime });
      return 201;
    },

    tick() {
      processAllDue();
    },

    status(itemId) {
      const item = getItem(itemId);
      if (!item) return null;

      processDueForItem(item, now());
      return item.state;
    },

    heldFor(itemId) {
      const item = getItem(itemId);
      if (!item) return null;

      processDueForItem(item, now());
      return item.state === 'set aside' ? item.reservedFor : null;
    },

    waiting(itemId) {
      const item = getItem(itemId);
      if (!item) return [];

      processDueForItem(item, now());

      const waitingMembers = [];
      for (const hold of item.queue) {
        if (item.state === 'set aside' && hold.memberId === item.reservedFor) {
          continue;
        }
        waitingMembers.push(hold.memberId);
      }

      return waitingMembers;
    }
  };
}
