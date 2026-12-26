const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  function makeItem() {
    return {
      status: 'available',
      borrower: null,
      heldFor: null,
      holds: []
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);

  function isOpen(hold) {
    return hold.state === 'waiting' || hold.state === 'ready';
  }

  function setAside(item, hold, now) {
    item.status = 'set aside';
    item.borrower = null;
    item.heldFor = hold.memberId;
    hold.state = 'ready';
    hold.pickupDeadline = now + PICKUP_WINDOW_MS;
  }

  function advanceQueue(item, now) {
    item.status = 'available';
    item.borrower = null;
    item.heldFor = null;

    const next = item.holds.find(hold => hold.state === 'waiting');
    if (next) {
      setAside(item, next, now);
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      item.heldFor = null;
      return true;
    }

    if (item.status === 'set aside' && item.heldFor === memberId) {
      const hold = item.holds.find(candidate =>
        candidate.state === 'ready' && candidate.memberId === memberId
      );

      if (!hold) {
        return false;
      }

      hold.state = 'collected';
      hold.pickupDeadline = null;
      item.status = 'lent';
      item.borrower = memberId;
      item.heldFor = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') {
      return;
    }

    advanceQueue(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) {
      return 401;
    }

    const item = items.get(itemId);
    if (!item) {
      return 404;
    }

    if (item.status === 'available') {
      return 409;
    }

    if (item.holds.some(hold => isOpen(hold) && hold.memberId === memberId)) {
      return 409;
    }

    if (item.status === 'lent' && item.borrower === memberId) {
      return 409;
    }

    if (item.status !== 'lent' && item.status !== 'set aside') {
      return 409;
    }

    item.holds.push({
      memberId,
      state: 'waiting',
      pickupDeadline: null
    });

    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      if (item.status !== 'set aside') {
        continue;
      }

      const ready = item.holds.find(hold => hold.state === 'ready');
      if (
        !ready ||
        ready.pickupDeadline === null ||
        now < ready.pickupDeadline
      ) {
        continue;
      }

      ready.state = 'expired';
      ready.pickupDeadline = null;
      advanceQueue(item, now);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    return item && item.status === 'set aside' ? item.heldFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return [];
    }

    return item.holds
      .filter(hold => hold.state === 'waiting')
      .map(hold => hold.memberId);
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
