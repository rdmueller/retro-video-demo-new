export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  const makeItem = (id) => ({
    id,
    state: 'available',
    borrower: null,
    holds: []
  });

  const items = new Map([
    ['saw', makeItem('saw')],
    ['drill', makeItem('drill')]
  ]);

  let nextHoldId = 1;
  const notifications = [];

  function deadlineAfter(nowMs) {
    const date = new Date(nowMs);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 3,
      23,
      59,
      59,
      999
    );
  }

  function readyHold(item) {
    return item.holds.find((hold) => hold.state === 'Ready') || null;
  }

  function firstWaitingHold(item) {
    return item.holds.find((hold) => hold.state === 'Waiting') || null;
  }

  function hasActiveHold(item, memberId) {
    return item.holds.some(
      (hold) =>
        hold.memberId === memberId &&
        (hold.state === 'Waiting' || hold.state === 'Ready')
    );
  }

  function notify(memberId, itemId, deadline) {
    notifications.push({ memberId, itemId, deadline });
  }

  function expireIfDue(item, now) {
    if (item.state !== 'setAside') return null;

    const ready = readyHold(item);
    if (!ready || !(now > ready.deadline)) return null;

    ready.state = 'Expired';

    const next = firstWaitingHold(item);
    if (next) {
      next.state = 'Ready';
      next.deadline = deadlineAfter(now);
      item.state = 'setAside';
      notify(next.memberId, item.id, next.deadline);
    } else {
      item.state = 'available';
      item.borrower = null;
    }

    return ready;
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    const now = clock.now();

    let requesterHoldExpired = false;
    if (item.state === 'setAside') {
      const ready = readyHold(item);
      if (ready && now > ready.deadline && ready.memberId === memberId) {
        requesterHoldExpired = true;
      }
    }

    expireIfDue(item, now);

    if (requesterHoldExpired) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'setAside') {
      const ready = readyHold(item);
      if (ready && ready.memberId === memberId) {
        ready.state = 'Fulfilled';
        ready.deadline = null;
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    const now = clock.now();
    item.borrower = null;

    const next = firstWaitingHold(item);
    if (next) {
      next.state = 'Ready';
      next.deadline = deadlineAfter(now);
      item.state = 'setAside';
      notify(next.memberId, item.id, next.deadline);
    } else {
      item.state = 'available';
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    const now = clock.now();
    expireIfDue(item, now);

    if (item.state === 'available') return 409;
    if (item.state === 'lent' && item.borrower === memberId) return 409;
    if (hasActiveHold(item, memberId)) return 409;

    item.holds.push({
      id: nextHoldId++,
      itemId: item.id,
      memberId,
      createdAt: now,
      state: 'Waiting',
      deadline: null
    });

    return 201;
  }

  function tick() {
    const now = clock.now();
    for (const item of items.values()) {
      expireIfDue(item, now);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    if (item.state === 'available') return 'available';
    if (item.state === 'lent') return 'lent';
    return 'set aside';
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'setAside') return null;

    const ready = readyHold(item);
    return ready ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return item.holds
      .filter((hold) => hold.state === 'Waiting')
      .map((hold) => hold.memberId);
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
