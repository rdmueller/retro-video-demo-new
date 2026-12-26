export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', borrower: null, current: null, queue: [] }],
    ['drill', { state: 'available', borrower: null, current: null, queue: [] }]
  ]);
  let nextHoldId = 1;

  function deadline(timestamp) {
    const date = new Date(timestamp);
    date.setUTCDate(date.getUTCDate() + 3);
    date.setUTCHours(23, 59, 0, 0);
    return date.getTime();
  }

  function setAside(item, hold, timestamp) {
    hold.state = 'setAside';
    hold.collectBy = deadline(timestamp);
    item.state = 'set aside';
    item.borrower = null;
    item.current = hold;
  }

  function expireIfOverdue(item, timestamp) {
    if (item.state !== 'set aside' || item.current === null) {
      return false;
    }

    const hold = item.current;
    if (!(timestamp > hold.collectBy)) {
      return false;
    }

    hold.state = 'expired';
    item.current = null;

    const next = item.queue.shift();
    if (next) {
      setAside(item, next, timestamp);
    } else {
      item.state = 'available';
      item.borrower = null;
    }
    return true;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.state === 'set aside') {
      expireIfOverdue(item, clock.now());

      if (item.state !== 'set aside' || item.current === null) {
        return false;
      }

      const hold = item.current;
      if (hold.memberId !== memberId) {
        return false;
      }

      hold.state = 'fulfilled';
      item.current = null;
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state !== 'available') {
      return false;
    }

    item.state = 'lent';
    item.borrower = memberId;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') {
      return;
    }

    item.borrower = null;
    item.current = null;

    const next = item.queue.shift();
    if (next) {
      setAside(item, next, clock.now());
    } else {
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) {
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

    const duplicate =
      (item.current !== null && item.current.memberId === memberId) ||
      item.queue.some(hold => hold.memberId === memberId);

    if (duplicate) {
      return 409;
    }

    item.queue.push({
      id: nextHoldId++,
      memberId,
      createdAt: clock.now(),
      state: 'waiting',
      collectBy: null
    });
    return 201;
  }

  function tick() {
    const timestamp = clock.now();
    for (const item of items.values()) {
      expireIfOverdue(item, timestamp);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set aside' || item.current === null) {
      return null;
    }
    return item.current.memberId;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return [];
    }
    return item.queue
      .filter(hold => hold.state === 'waiting')
      .map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
