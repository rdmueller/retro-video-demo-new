export function create(clock) {
  const PICKUP_WINDOW = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldId = 1;

  function makeItem() {
    return {
      state: 'available',
      borrower: null,
      holds: [],
      heldFor: null,
      expiresAt: null
    };
  }

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);

  function setAside(item, start) {
    const hold = item.holds[0];
    hold.state = 'set aside';
    item.state = 'set aside';
    item.borrower = null;
    item.heldFor = hold.memberId;
    item.expiresAt = start + PICKUP_WINDOW;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'set aside' && item.heldFor === memberId) {
      const hold = item.holds.shift();
      if (hold) hold.state = 'fulfilled';
      item.state = 'lent';
      item.borrower = memberId;
      item.heldFor = null;
      item.expiresAt = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    item.borrower = null;
    if (item.holds.length === 0) {
      item.state = 'available';
      item.heldFor = null;
      item.expiresAt = null;
    } else {
      setAside(item, clock.now());
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;
    if (item.state === 'available') return 409;
    if (item.holds.some(hold => hold.memberId === memberId)) return 409;

    item.holds.push({
      id: `hold-${nextHoldId++}`,
      memberId,
      createdAt: clock.now(),
      state: 'waiting'
    });
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      // Process consecutive windows in order if a large time jump makes several due.
      while (item.state === 'set aside' && now >= item.expiresAt) {
        const expiredAt = item.expiresAt;
        const hold = item.holds.shift();
        if (hold) hold.state = 'expired';

        item.heldFor = null;
        item.expiresAt = null;

        if (item.holds.length > 0) {
          setAside(item, expiredAt);
        } else {
          item.state = 'available';
          item.borrower = null;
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
    return item && item.state === 'set aside' ? item.heldFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item || item.state === 'available') return [];

    const firstWaiting = item.state === 'set aside' ? 1 : 0;
    return item.holds.slice(firstWaiting).map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
