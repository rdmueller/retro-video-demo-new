export function create(clock) {
  const SET_ASIDE_MS = 72 * 60 * 60 * 1000;

  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, {
      state: 'available',
      holder: null,
      holds: [],
      reserved: null
    });
  }

  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldId = 1;

  function now() {
    return clock.now();
  }

  function removeHold(item, hold) {
    const index = item.holds.indexOf(hold);
    if (index !== -1) item.holds.splice(index, 1);
    if (item.reserved === hold) item.reserved = null;
  }

  function expireItem(item, currentTime) {
    while (
      item.state === 'set aside' &&
      item.reserved &&
      currentTime >= item.reserved.expiresAt
    ) {
      const expired = item.reserved;
      const dueAt = expired.expiresAt;
      removeHold(item, expired);

      if (item.holds.length > 0) {
        const next = item.holds[0];
        next.state = 'SET_ASIDE';
        next.expiresAt = dueAt + SET_ASIDE_MS;
        item.reserved = next;
        item.state = 'set aside';
        item.holder = null;
      } else {
        item.reserved = null;
        item.holder = null;
        item.state = 'available';
        break;
      }
    }
  }

  function refreshAll(currentTime = now()) {
    for (const item of items.values()) {
      if (item.state === 'set aside') {
        expireItem(item, currentTime);
      }
    }
  }

  function lend(itemId, memberId) {
    const currentTime = now();
    refreshAll(currentTime);

    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.holder = memberId;
      item.reserved = null;
      return true;
    }

    if (item.state === 'lent') return false;

    if (item.state === 'set aside') {
      if (!item.reserved || item.reserved.memberId !== memberId) {
        return false;
      }

      const hold = item.reserved;
      removeHold(item, hold);
      item.state = 'lent';
      item.holder = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const currentTime = now();
    refreshAll(currentTime);

    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    item.holder = null;

    if (item.holds.length > 0) {
      const head = item.holds[0];
      head.state = 'SET_ASIDE';
      head.expiresAt = currentTime + SET_ASIDE_MS;
      item.reserved = head;
      item.state = 'set aside';
    } else {
      item.reserved = null;
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    const currentTime = now();
    refreshAll(currentTime);

    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return 404;

    if (item.state !== 'lent') return 409;

    if (item.holds.some(hold => hold.memberId === memberId)) {
      return 409;
    }

    item.holds.push({
      id: nextHoldId++,
      memberId,
      state: 'WAITING',
      expiresAt: null,
      placedAt: currentTime
    });

    return 201;
  }

  function tick() {
    refreshAll(now());
  }

  function status(itemId) {
    refreshAll();

    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    refreshAll();

    const item = items.get(itemId);
    if (item && item.state === 'set aside' && item.reserved) {
      return item.reserved.memberId;
    }
    return null;
  }

  function waiting(itemId) {
    refreshAll();

    const item = items.get(itemId);
    if (!item) return [];

    return item.holds
      .filter(hold => hold.state === 'WAITING')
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
