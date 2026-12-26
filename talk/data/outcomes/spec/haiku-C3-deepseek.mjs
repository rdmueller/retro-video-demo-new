const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEM_IDS = ['saw', 'drill'];

export function create(clock) {
  let nextHoldId = 1;
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      queue: []
    });
  }

  function makeHold(itemId, memberId, now) {
    return {
      holdId: `hold-${nextHoldId++}`,
      itemId,
      memberId,
      status: 'QUEUED',
      enqueuedAt: now,
      setAsideAt: null,
      pickupDeadline: null
    };
  }

  function placeHold(memberId, itemId) {
    if (typeof memberId !== 'string' || !MEMBERS.has(memberId)) {
      return 401;
    }

    const item = items.get(itemId);
    if (!item) {
      return 404;
    }

    if (item.state === 'available') {
      return 422;
    }

    const existing = item.queue.findIndex((hold) => hold.memberId === memberId);
    if (existing !== -1) {
      return 409;
    }

    const now = clock.now();
    item.queue.push(makeHold(itemId, memberId, now));
    return 201;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || typeof memberId !== 'string' || !MEMBERS.has(memberId)) {
      return false;
    }

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'lent') {
      return false;
    }

    if (item.state === 'set aside') {
      const head = item.queue[0];
      if (!head || head.memberId !== memberId || head.status !== 'SET_ASIDE') {
        return false;
      }

      const now = clock.now();
      if (now >= head.pickupDeadline) {
        return false;
      }

      head.status = 'FULFILLED';
      item.queue.shift();
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') {
      return;
    }

    item.borrower = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      return;
    }

    const now = clock.now();
    const head = item.queue[0];
    head.status = 'SET_ASIDE';
    head.setAsideAt = now;
    head.pickupDeadline = now + PICKUP_WINDOW_MS;
    item.state = 'set aside';
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      if (item.state !== 'set aside') {
        continue;
      }

      const head = item.queue[0];
      if (!head || head.status !== 'SET_ASIDE') {
        continue;
      }

      if (now < head.pickupDeadline) {
        continue;
      }

      head.status = 'EXPIRED';
      item.queue.shift();

      if (item.queue.length === 0) {
        item.state = 'available';
      } else {
        const next = item.queue[0];
        next.status = 'SET_ASIDE';
        next.setAsideAt = now;
        next.pickupDeadline = now + PICKUP_WINDOW_MS;
        item.state = 'set aside';
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set aside') {
      return null;
    }
    return item.queue[0] ? item.queue[0].memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return [];
    }

    const start = item.state === 'set aside' ? 1 : 0;
    return item.queue
      .slice(start)
      .filter((hold) => hold.status === 'QUEUED')
      .map((hold) => hold.memberId);
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting
  };
}
