export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', borrower: null, holds: [] }],
    ['drill', { state: 'available', borrower: null, holds: [] }]
  ]);

  let nextHoldNumber = 1;

  function compareHolds(a, b) {
    if (a.createdAt !== b.createdAt) {
      return a.createdAt - b.createdAt;
    }
    return a.number - b.number;
  }

  function firstWaiting(item) {
    const holds = item.holds
      .filter(hold => hold.status === 'waiting')
      .sort(compareHolds);
    return holds.length > 0 ? holds[0] : null;
  }

  function collectionDeadline(readyAt) {
    const date = new Date(readyAt);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 4);
    return date.getTime();
  }

  function promote(item, hold, at) {
    hold.status = 'ready';
    hold.readyAt = at;
    hold.expiresAt = collectionDeadline(at);
    hold.closedAt = null;
    hold.closeReason = null;
    item.state = 'set aside';
    item.borrower = null;
  }

  function expireDue(at) {
    for (const item of items.values()) {
      const ready = item.holds.find(hold => hold.status === 'ready');
      if (!ready || ready.expiresAt === null || at < ready.expiresAt) {
        continue;
      }

      ready.status = 'expired';
      ready.expiresAt = null;
      ready.closedAt = at;
      ready.closeReason = 'expired';

      const next = firstWaiting(item);
      if (next) {
        promote(item, next, at);
      } else {
        item.state = 'available';
        item.borrower = null;
      }
    }
  }

  function lend(itemId, memberId) {
    const at = clock.now();
    expireDue(at);

    const item = items.get(itemId);
    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state !== 'set aside') {
      return false;
    }

    const ready = item.holds.find(hold => hold.status === 'ready');
    if (!ready || ready.memberId !== memberId) {
      return false;
    }

    ready.status = 'fulfilled';
    ready.expiresAt = null;
    ready.closedAt = at;
    ready.closeReason = 'fulfilled';
    item.state = 'lent';
    item.borrower = memberId;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') {
      return;
    }

    const at = clock.now();
    item.borrower = null;

    const next = firstWaiting(item);
    if (next) {
      promote(item, next, at);
    } else {
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) {
      return 401;
    }

    const at = clock.now();
    expireDue(at);

    const item = items.get(itemId);
    if (!item) {
      return 404;
    }

    if (item.state !== 'lent' && item.state !== 'set aside') {
      return 409;
    }

    if (item.state === 'lent' && item.borrower === memberId) {
      return 409;
    }

    const duplicate = item.holds.some(hold =>
      hold.memberId === memberId &&
      (hold.status === 'waiting' || hold.status === 'ready')
    );
    if (duplicate) {
      return 409;
    }

    const number = nextHoldNumber++;
    item.holds.push({
      id: `h_${number}`,
      number,
      itemId,
      memberId,
      status: 'waiting',
      createdAt: at,
      readyAt: null,
      expiresAt: null,
      closedAt: null,
      closeReason: null
    });

    return 201;
  }

  function tick() {
    expireDue(clock.now());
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
    const ready = item.holds.find(hold => hold.status === 'ready');
    return ready ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return [];
    }
    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort(compareHolds)
      .map(hold => hold.memberId);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
