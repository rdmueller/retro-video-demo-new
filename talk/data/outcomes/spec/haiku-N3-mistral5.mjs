const SET_ASIDE_DURATION_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  for (const itemId of ['saw', 'drill']) {
    items.set(itemId, {
      state: 'available',
      borrower: null,
      queue: [],
      setAsideFor: null,
      setAsideUntil: null
    });
  }

  function makeAvailable(item) {
    item.state = 'available';
    item.borrower = null;
    item.setAsideFor = null;
    item.setAsideUntil = null;
  }

  function setAside(item, start) {
    item.borrower = null;

    if (item.queue.length === 0) {
      makeAvailable(item);
      return;
    }

    const head = item.queue[0];
    head.status = 'SET_ASIDE';
    item.state = 'set aside';
    item.setAsideFor = head.memberId;
    item.setAsideUntil = start + SET_ASIDE_DURATION_MS;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'set aside') {
      if (
        item.setAsideFor !== memberId ||
        clock.now() >= item.setAsideUntil
      ) {
        return false;
      }

      const hold = item.queue.shift();
      if (hold) hold.status = 'FULFILLED';
    } else if (item.state !== 'available') {
      return false;
    }

    item.state = 'lent';
    item.borrower = memberId;
    item.setAsideFor = null;
    item.setAsideUntil = null;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    setAside(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;
    if (!members.has(memberId)) return 403;
    if (item.state === 'available') return 409;

    if (item.queue.some(hold => hold.memberId === memberId)) {
      return 409;
    }

    item.queue.push({ memberId, status: 'QUEUED' });
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      if (
        item.state !== 'set aside' ||
        now < item.setAsideUntil
      ) {
        continue;
      }

      const expired = item.queue.shift();
      if (expired) expired.status = 'EXPIRED';

      setAside(item, now);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    return item && item.state === 'set aside'
      ? item.setAsideFor
      : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item || item.state === 'available') return [];

    const holds = item.state === 'set aside'
      ? item.queue.slice(1)
      : item.queue;

    return holds.map(hold => hold.memberId);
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
