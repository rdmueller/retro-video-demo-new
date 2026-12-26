const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  const makeItem = () => ({
    status: 'available',
    lentTo: null,
    queue: [],
    reservedFor: null,
    reservedUntil: null,
  });

  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()],
  ]);

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.lentTo = memberId;
      return true;
    }

    if (item.status === 'set aside' && item.reservedFor === memberId) {
      item.status = 'lent';
      item.lentTo = memberId;
      item.reservedFor = null;
      item.reservedUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.lentTo = null;

    if (item.queue.length > 0) {
      item.status = 'set aside';
      item.reservedFor = item.queue.shift();
      item.reservedUntil = clock.now() + THREE_DAYS;
    } else {
      item.status = 'available';
      item.reservedFor = null;
      item.reservedUntil = null;
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) return 404;
    if (item.status !== 'lent') return 409;
    if (item.queue.includes(memberId)) return 409;

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (item.status === 'set aside' && now >= item.reservedUntil) {
        const due = item.reservedUntil;

        item.reservedFor = null;
        item.reservedUntil = null;

        if (item.queue.length > 0) {
          item.reservedFor = item.queue.shift();
          item.reservedUntil = due + THREE_DAYS;
        } else {
          item.status = 'available';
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
    return item && item.status === 'set aside' ? item.reservedFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    return item ? item.queue.slice() : [];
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
