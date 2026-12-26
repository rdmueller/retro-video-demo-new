export function create(clock) {
  const members = new Map([
    ['ann', { id: 'ann', email: 'ann@example.com' }],
    ['ben', { id: 'ben', email: 'ben@example.com' }],
    ['cem', { id: 'cem', email: 'cem@example.com' }],
    ['dia', { id: 'dia', email: 'dia@example.com' }],
  ]);

  const items = new Map([
    ['saw', { id: 'saw', status: 'available', borrowerId: null, holds: [] }],
    ['drill', { id: 'drill', status: 'available', borrowerId: null, holds: [] }],
  ]);

  let nextHoldId = 1;
  const notifications = [];

  function currentTime() {
    return clock.now();
  }

  function pickupDeadline(setAsideAt) {
    const date = new Date(setAsideAt);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 3,
      23,
      59,
      59,
      0
    );
  }

  function hasOpenHold(item, memberId) {
    return item.holds.some(
      (hold) =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
    );
  }

  function firstWaitingHold(item) {
    return item.holds.find((hold) => hold.status === 'waiting') || null;
  }

  function readyHold(item) {
    return item.holds.find((hold) => hold.status === 'ready') || null;
  }

  function notifyReadyHold(item, hold) {
    const member = members.get(hold.memberId);
    if (!member) return;
    notifications.push({
      to: member.email,
      itemId: item.id,
      holdId: hold.id,
      pickupUntil: hold.pickupUntil,
    });
  }

  function setAsideFor(item, hold, at) {
    hold.status = 'ready';
    hold.pickupUntil = pickupDeadline(at);
    item.status = 'set aside';
    item.borrowerId = null;
    notifyReadyHold(item, hold);
  }

  function makeAvailable(item) {
    item.status = 'available';
    item.borrowerId = null;
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    if (item.status === 'available') return 409;

    if (item.status === 'lent' && item.borrowerId === memberId) {
      return 409;
    }

    if (hasOpenHold(item, memberId)) return 409;

    item.holds.push({
      id: nextHoldId++,
      itemId,
      memberId,
      createdAt: currentTime(),
      status: 'waiting',
      pickupUntil: null,
    });

    return 201;
  }

  function lend(itemId, memberId) {
    if (!members.has(memberId)) return false;

    const item = items.get(itemId);
    if (!item) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrowerId = memberId;
      return true;
    }

    if (item.status === 'set aside') {
      const hold = readyHold(item);
      if (!hold || hold.memberId !== memberId) return false;

      hold.status = 'fulfilled';
      hold.pickupUntil = null;
      item.status = 'lent';
      item.borrowerId = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.borrowerId = null;

    const next = firstWaitingHold(item);
    if (next) {
      setAsideFor(item, next, currentTime());
    } else {
      makeAvailable(item);
    }
  }

  function tick() {
    const now = currentTime();

    for (const item of items.values()) {
      if (item.status !== 'set aside') continue;

      const ready = readyHold(item);
      if (!ready || ready.pickupUntil === null || now <= ready.pickupUntil) {
        continue;
      }

      const previous = {
        readyStatus: ready.status,
        readyPickupUntil: ready.pickupUntil,
        itemStatus: item.status,
        borrowerId: item.borrowerId,
      };

      const next = firstWaitingHold(item);
      const nextPrevious = next
        ? { status: next.status, pickupUntil: next.pickupUntil }
        : null;

      try {
        ready.status = 'expired';
        ready.pickupUntil = null;

        if (next) {
          setAsideFor(item, next, now);
        } else {
          makeAvailable(item);
        }
      } catch {
        ready.status = previous.readyStatus;
        ready.pickupUntil = previous.readyPickupUntil;
        item.status = previous.itemStatus;
        item.borrowerId = previous.borrowerId;

        if (next && nextPrevious) {
          next.status = nextPrevious.status;
          next.pickupUntil = nextPrevious.pickupUntil;
        }
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'set aside') return null;

    const hold = readyHold(item);
    return hold ? hold.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    return item.holds
      .filter((hold) => hold.status === 'waiting')
      .map((hold) => hold.memberId);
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
