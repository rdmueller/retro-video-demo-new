const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function createItem() {
    return {
      status: 'available',
      queue: [],
      reservedFor: null,
      windowEndsAt: null,
      borrower: null,
    };
  }

  const items = new Map([
    ['saw', createItem()],
    ['drill', createItem()],
  ]);

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      item.reservedFor = null;
      item.windowEndsAt = null;
      return true;
    }

    if (item.status === 'set aside' && item.reservedFor === memberId) {
      if (item.windowEndsAt === null || clock.now() >= item.windowEndsAt) {
        return false;
      }

      item.status = 'lent';
      item.borrower = memberId;
      item.queue = item.queue.filter((member) => member !== memberId);
      item.reservedFor = null;
      item.windowEndsAt = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.borrower = null;

    if (item.queue.length > 0) {
      item.status = 'set aside';
      item.reservedFor = item.queue[0];
      item.windowEndsAt = clock.now() + THREE_DAYS;
    } else {
      item.status = 'available';
      item.reservedFor = null;
      item.windowEndsAt = null;
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return 404;

    if (item.status !== 'lent') return 409;
    if (item.queue.includes(memberId)) return 409;

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (
        item.status === 'set aside' &&
        item.windowEndsAt !== null &&
        item.windowEndsAt <= now
      ) {
        const dueAt = item.windowEndsAt;
        const expiredMember = item.reservedFor;

        item.queue = item.queue.filter((member) => member !== expiredMember);
        item.reservedFor = null;
        item.windowEndsAt = null;

        if (item.queue.length > 0) {
          item.status = 'set aside';
          item.reservedFor = item.queue[0];
          item.windowEndsAt = dueAt + THREE_DAYS;
        } else {
          item.status = 'available';
        }
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.status : undefined;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    return item && item.status === 'set aside' ? item.reservedFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    if (item.status === 'set aside' && item.reservedFor !== null) {
      return item.queue.filter((member) => member !== item.reservedFor);
    }

    return item.queue.slice();
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting,
  };
}
