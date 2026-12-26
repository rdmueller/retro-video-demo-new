export function create(clock) {
  const RESERVATION_DURATION = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'AVAILABLE', borrower: null, holds: [] }],
    ['drill', { state: 'AVAILABLE', borrower: null, holds: [] }]
  ]);
  let holdSequence = 0;

  function queuedHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'QUEUED')
      .sort((a, b) => a.createdAt - b.createdAt || a.order - b.order);
  }

  function reservedHold(item) {
    return item.holds.find(hold => hold.status === 'RESERVED') || null;
  }

  function promoteNextOrMakeAvailable(item, now) {
    const next = queuedHolds(item)[0];
    item.borrower = null;

    if (!next) {
      item.state = 'AVAILABLE';
      return;
    }

    next.status = 'RESERVED';
    next.reservedUntil = now + RESERVATION_DURATION;
    item.state = 'HELD';
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.state === 'AVAILABLE') {
      item.state = 'LOANED';
      item.borrower = memberId;
      return true;
    }

    if (item.state !== 'HELD') return false;

    const hold = reservedHold(item);
    if (!hold || hold.memberId !== memberId) return false;

    hold.status = 'FULFILLED';
    item.state = 'LOANED';
    item.borrower = memberId;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'LOANED') return;
    promoteNextOrMakeAvailable(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;
    if (!members.has(memberId)) return 422;

    const alreadyHolds = item.holds.some(hold =>
      hold.memberId === memberId &&
      (hold.status === 'QUEUED' || hold.status === 'RESERVED')
    );
    if (alreadyHolds) return 409;
    if (item.state !== 'LOANED') return 422;

    const createdAt = clock.now();
    const order = ++holdSequence;
    item.holds.push({
      holdId: `hold-${order}`,
      itemId,
      memberId,
      status: 'QUEUED',
      createdAt,
      reservedUntil: null,
      order
    });
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      const hold = reservedHold(item);
      if (hold && hold.reservedUntil < now) {
        hold.status = 'EXPIRED';
        promoteNextOrMakeAvailable(item, now);
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;
    if (item.state === 'LOANED') return 'lent';
    if (item.state === 'HELD') return 'set aside';
    return 'available';
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'HELD') return null;
    const hold = reservedHold(item);
    return hold ? hold.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];
    return queuedHolds(item).map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
