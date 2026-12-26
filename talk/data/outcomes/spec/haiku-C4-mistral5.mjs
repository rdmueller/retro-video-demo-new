const SET_ASIDE_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Map([
    ['ann', { active: true }],
    ['ben', { active: true }],
    ['cem', { active: true }],
    ['dia', { active: true }]
  ]);

  function newItem() {
    return {
      state: 'available',
      borrower: null,
      queue: [],
      setAsideFor: null,
      setAsideUntil: null
    };
  }

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  function makeAvailable(item) {
    item.state = 'available';
    item.borrower = null;
    item.setAsideFor = null;
    item.setAsideUntil = null;
  }

  function setAside(item, startedAt) {
    const head = item.queue[0];
    item.state = 'set aside';
    item.borrower = null;
    item.setAsideFor = head.memberId;
    item.setAsideUntil = startedAt + SET_ASIDE_MS;
    head.state = 'setAside';
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    const member = members.get(memberId);

    if (!item || !member || !member.active) return false;

    if (item.state === 'available') {
      if (item.queue.length !== 0) return false;

      item.state = 'lent';
      item.borrower = memberId;
      item.setAsideFor = null;
      item.setAsideUntil = null;
      return true;
    }

    if (
      item.state !== 'set aside' ||
      item.setAsideFor !== memberId ||
      item.queue.length === 0 ||
      item.queue[0].memberId !== memberId
    ) {
      return false;
    }

    // Collection at or after the expiry is not allowed. The expiry itself is
    // processed by tick(), so a rejected lend leaves all state unchanged.
    if (clock.now() >= item.setAsideUntil) return false;

    const collected = item.queue.shift();
    collected.state = 'collected';

    item.state = 'lent';
    item.borrower = memberId;
    item.setAsideFor = null;
    item.setAsideUntil = null;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    if (item.queue.length === 0) {
      makeAvailable(item);
      return;
    }

    const returnedAt = clock.now();
    setAside(item, returnedAt);
  }

  function placeHold(memberId, itemId) {
    if (memberId === undefined || memberId === null) return 401;

    const member = members.get(memberId);
    if (!member) return 401;
    if (!member.active) return 403;

    const item = items.get(itemId);
    if (!item) return 404;
    if (item.state !== 'lent') return 409;

    if (item.queue.some(hold => hold.memberId === memberId)) return 409;

    // This check-and-append is synchronous, so placements cannot interleave
    // and duplicate or reorder queue positions.
    item.queue.push({ memberId, state: 'queued' });
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (
        item.state === 'set aside' &&
        item.setAsideUntil !== null &&
        now >= item.setAsideUntil
      ) {
        const expiredAt = item.setAsideUntil;
        const expired = item.queue.shift();
        if (expired) expired.state = 'expired';

        if (item.queue.length === 0) {
          makeAvailable(item);
        } else {
          // The next set-aside starts when the previous one expired. If that
          // expiry is also due, the loop processes it during this same tick.
          setAside(item, expiredAt);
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
    return item && item.state === 'set aside' ? item.setAsideFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return item.queue
      .filter(hold => hold.state === 'queued')
      .map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
