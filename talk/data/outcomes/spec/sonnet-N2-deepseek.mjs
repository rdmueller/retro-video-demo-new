export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function makeItem() {
    return {
      status: 'available',
      borrower: null,
      queue: [],
      pickupUntil: null
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);

  function deadlineAfterThreeDays(ms) {
    const date = new Date(ms);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 3,
      23,
      59,
      59,
      999
    );
  }

  function getItem(itemId) {
    return items.get(itemId);
  }

  function processItemDue(item, now) {
    while (
      item.status === 'set aside' &&
      item.pickupUntil !== null &&
      now > item.pickupUntil
    ) {
      const expiredDeadline = item.pickupUntil;
      item.queue.shift();

      if (item.queue.length === 0) {
        item.status = 'available';
        item.pickupUntil = null;
      } else {
        item.status = 'set aside';
        item.pickupUntil = deadlineAfterThreeDays(expiredDeadline + 1);
      }
    }
  }

  function processDue(now) {
    for (const item of items.values()) {
      processItemDue(item, now);
    }
  }

  function lend(itemId, memberId) {
    const now = clock.now();
    processDue(now);

    const item = getItem(itemId);
    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      item.pickupUntil = null;
      return true;
    }

    if (item.status === 'set aside' && item.queue[0] === memberId) {
      item.queue.shift();
      item.status = 'lent';
      item.borrower = memberId;
      item.pickupUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const now = clock.now();
    processDue(now);

    const item = getItem(itemId);
    if (!item || item.status !== 'lent') {
      return;
    }

    item.borrower = null;

    if (item.queue.length > 0) {
      item.status = 'set aside';
      item.pickupUntil = deadlineAfterThreeDays(now);
    } else {
      item.status = 'available';
      item.pickupUntil = null;
    }
  }

  function placeHold(memberId, itemId) {
    const now = clock.now();
    processDue(now);

    if (!members.has(memberId)) {
      return 401;
    }

    const item = getItem(itemId);
    if (!item) {
      return 404;
    }

    if (item.status === 'available') {
      return 409;
    }

    if (item.status === 'lent' && item.borrower === memberId) {
      return 409;
    }

    if (item.queue.includes(memberId)) {
      return 409;
    }

    item.queue.push(memberId);
    return 201;
  }

  function cancelHold(a, b) {
    let memberId = a;
    let itemId = b;

    if (!items.has(itemId) && items.has(memberId)) {
      memberId = b;
      itemId = a;
    }

    const now = clock.now();
    processDue(now);

    if (!members.has(memberId)) {
      return 401;
    }

    const item = getItem(itemId);
    if (!item) {
      return 404;
    }

    const index = item.queue.indexOf(memberId);
    if (index === -1) {
      return 404;
    }

    const wasSetAsideForMember =
      item.status === 'set aside' && index === 0;

    item.queue.splice(index, 1);

    if (wasSetAsideForMember) {
      if (item.queue.length > 0) {
        item.status = 'set aside';
        item.pickupUntil = deadlineAfterThreeDays(now);
      } else {
        item.status = 'available';
        item.pickupUntil = null;
      }
    }

    return 204;
  }

  function tick() {
    processDue(clock.now());
  }

  function status(itemId) {
    const now = clock.now();
    processDue(now);

    const item = getItem(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    const now = clock.now();
    processDue(now);

    const item = getItem(itemId);
    if (!item || item.status !== 'set aside') {
      return null;
    }

    return item.queue.length > 0 ? item.queue[0] : null;
  }

  function waiting(itemId) {
    const now = clock.now();
    processDue(now);

    const item = getItem(itemId);
    if (!item) {
      return [];
    }

    if (item.status === 'set aside') {
      return item.queue.slice(1);
    }

    return item.queue.slice();
  }

  const api = {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting
  };

  Object.defineProperty(api, 'cancelHold', {
    value: cancelHold,
    enumerable: false
  });

  return api;
}
