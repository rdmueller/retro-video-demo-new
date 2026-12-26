export function create(clock) {
  const PICKUP_WINDOW_MS = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', loanMember: null, holds: [] }],
    ['drill', { state: 'available', loanMember: null, holds: [] }],
  ]);

  let holdSequence = 0;

  function currentTime() {
    return Number(clock.now());
  }

  function findReady(item) {
    for (const hold of item.holds) {
      if (hold.status === 'READY') return hold;
    }
    return null;
  }

  function findNextWaiting(item) {
    for (const hold of item.holds) {
      if (hold.status === 'WAITING') return hold;
    }
    return null;
  }

  function expireItem(item) {
    if (!item) return;

    const now = currentTime();
    let ready = findReady(item);

    while (ready && ready.pickupDeadline !== null && now > ready.pickupDeadline) {
      ready.status = 'EXPIRED';

      const next = findNextWaiting(item);
      if (next) {
        next.status = 'READY';
        next.pickupDeadline = now + PICKUP_WINDOW_MS;
        item.state = 'set aside';
        item.loanMember = null;
      } else {
        item.state = 'available';
        item.loanMember = null;
      }

      ready = findReady(item);
    }
  }

  function expireAll() {
    for (const item of items.values()) {
      expireItem(item);
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    const now = currentTime();
    const expiredOwnReadyHold = item.holds.some(
      (hold) =>
        hold.status === 'READY' &&
        hold.memberId === memberId &&
        hold.pickupDeadline !== null &&
        now > hold.pickupDeadline
    );

    expireItem(item);

    if (expiredOwnReadyHold) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.loanMember = memberId;
      return true;
    }

    if (item.state === 'set aside') {
      const ready = findReady(item);
      if (!ready || ready.memberId !== memberId) return false;

      ready.status = 'COLLECTED';
      item.state = 'lent';
      item.loanMember = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) return;

    expireItem(item);
    if (item.state !== 'lent') return;

    const now = currentTime();
    item.loanMember = null;

    const next = findNextWaiting(item);
    if (next) {
      next.status = 'READY';
      next.pickupDeadline = now + PICKUP_WINDOW_MS;
      item.state = 'set aside';
    } else {
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;

    expireItem(item);

    if (!members.has(memberId)) return 404;
    if (item.state === 'available') return 409;
    if (item.loanMember === memberId) return 409;

    const alreadyHeld = item.holds.some(
      (hold) =>
        (hold.status === 'WAITING' || hold.status === 'READY') &&
        hold.memberId === memberId
    );
    if (alreadyHeld) return 409;

    item.holds.push({
      id: `hold-${++holdSequence}`,
      itemId,
      memberId,
      status: 'WAITING',
      createdAt: currentTime(),
      pickupDeadline: null,
    });

    return 201;
  }

  function tick() {
    expireAll();
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    expireItem(item);
    return item.state;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    expireItem(item);

    if (item.state !== 'set aside') return null;

    const ready = findReady(item);
    return ready ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    expireItem(item);

    const result = [];
    for (const hold of item.holds) {
      if (hold.status === 'WAITING') {
        result.push(hold.memberId);
      }
    }
    return result;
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
