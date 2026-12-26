export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  const newItem = () => ({
    state: 'available',
    borrower: null,
    ready: null,
    queue: []
  });

  const items = new Map([
    ['saw', newItem()],
    ['drill', newItem()]
  ]);

  // Collectable through 23:59 on the third following calendar day;
  // therefore the expiry instant is the midnight after that day.
  function pickupExpiry(setAsideAt) {
    const expiry = new Date(setAsideAt);
    expiry.setUTCHours(0, 0, 0, 0);
    expiry.setUTCDate(expiry.getUTCDate() + 4);
    return expiry.getTime();
  }

  function setAside(item, memberId, at) {
    item.state = 'set aside';
    item.borrower = null;
    item.ready = {
      memberId,
      expiresAt: pickupExpiry(at)
    };
  }

  function expireDue(now) {
    for (const item of items.values()) {
      if (
        item.state === 'set aside' &&
        item.ready !== null &&
        now >= item.ready.expiresAt
      ) {
        item.ready = null;

        if (item.queue.length === 0) {
          item.state = 'available';
          item.borrower = null;
        } else {
          setAside(item, item.queue.shift(), now);
        }
      }
    }
  }

  function refresh() {
    const now = clock.now();
    expireDue(now);
    return now;
  }

  function lend(itemId, memberId) {
    if (!members.has(memberId)) return false;

    const item = items.get(itemId);
    if (!item) return false;

    refresh();

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (
      item.state === 'set aside' &&
      item.ready !== null &&
      item.ready.memberId === memberId
    ) {
      item.ready = null;
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) return;

    const now = refresh();
    if (item.state !== 'lent') return;

    item.borrower = null;
    item.ready = null;

    if (item.queue.length === 0) {
      item.state = 'available';
    } else {
      setAside(item, item.queue.shift(), now);
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    refresh();

    if (item.state === 'available') return 409;

    if (
      (item.ready !== null && item.ready.memberId === memberId) ||
      item.queue.includes(memberId)
    ) {
      return 409;
    }

    if (item.borrower === memberId) return 409;

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    refresh();
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    refresh();
    return item.state;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    refresh();
    return item.state === 'set aside' && item.ready !== null
      ? item.ready.memberId
      : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    refresh();
    return item.queue.slice();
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
