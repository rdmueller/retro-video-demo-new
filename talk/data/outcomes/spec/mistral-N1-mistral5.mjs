export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const reservationDuration = 3 * 24 * 60 * 60 * 1000;

  const items = new Map(
    ['saw', 'drill'].map((itemId) => [
      itemId,
      {
        state: 'available',
        lentTo: null,
        queue: [],
        reservation: null,
      },
    ])
  );

  function reserveNext(item, now) {
    item.lentTo = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      item.reservation = null;
      return;
    }

    const memberId = item.queue.shift();
    item.state = 'set aside';
    item.reservation = {
      memberId,
      reservedAt: now,
      expiresAt: now + reservationDuration,
    };
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);

    if (!item || !members.has(memberId)) {
      return false;
    }

    if (item.state === 'available') {
      item.state = 'lent';
      item.lentTo = memberId;
      return true;
    }

    if (
      item.state === 'set aside' &&
      item.reservation !== null &&
      item.reservation.memberId === memberId
    ) {
      item.state = 'lent';
      item.lentTo = memberId;
      item.reservation = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);

    if (!item || item.state !== 'lent') {
      return;
    }

    reserveNext(item, clock.now());
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) {
      return 401;
    }

    const item = items.get(itemId);

    if (!item) {
      return 404;
    }

    if (item.queue.includes(memberId)) {
      return 409;
    }

    if (item.state !== 'lent') {
      return 409;
    }

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      if (
        item.state === 'set aside' &&
        item.reservation !== null &&
        now >= item.reservation.expiresAt
      ) {
        reserveNext(item, now);
      }
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    return item && item.reservation ? item.reservation.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    return item ? [...item.queue] : [];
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
