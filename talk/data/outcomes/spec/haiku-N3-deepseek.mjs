const SET_ASIDE_DURATION_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'available',
      queue: [],
      deadline: null,
    });
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.deadline = null;
      return true;
    }

    if (item.state === 'set aside') {
      if (item.queue.length === 0) return false;
      if (item.deadline !== null && clock.now() >= item.deadline) return false;
      if (item.queue[0] !== memberId) return false;

      item.queue.shift();
      item.state = 'lent';
      item.deadline = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    if (item.queue.length === 0) {
      item.state = 'available';
      item.deadline = null;
    } else {
      item.state = 'set aside';
      item.deadline = clock.now() + SET_ASIDE_DURATION_MS;
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;
    if (!members.has(memberId)) return 403;

    if (item.state === 'available') return 409;
    if (item.queue.includes(memberId)) return 409;

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (
        item.state === 'set aside' &&
        item.deadline !== null &&
        now >= item.deadline
      ) {
        const expiredAt = item.deadline;
        item.queue.shift();

        if (item.queue.length === 0) {
          item.state = 'available';
          item.deadline = null;
        } else {
          item.state = 'set aside';
          item.deadline = expiredAt + SET_ASIDE_DURATION_MS;
        }
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set aside' || item.queue.length === 0) {
      return null;
    }
    return item.queue[0];
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    if (item.state === 'set aside') {
      return item.queue.slice(1);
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
