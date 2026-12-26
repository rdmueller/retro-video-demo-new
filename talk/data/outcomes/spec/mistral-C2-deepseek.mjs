export function create(clock) {
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

  const items = {
    saw: makeItem('saw'),
    drill: makeItem('drill'),
  };

  let holdSeq = 0;
  const notifications = [];

  function makeItem(id) {
    return {
      id,
      status: 'available', // 'available' | 'lent' | 'set aside'
      reservedFor: null,
      reservedUntil: null,
      queue: [], // active holds: Queued or Reserved, in FIFO order
      loan: null,
    };
  }

  function getItem(itemId) {
    return items[itemId] || null;
  }

  function isKnownMember(memberId) {
    return MEMBERS.has(memberId);
  }

  function notify(memberId, itemId) {
    notifications.push({ memberId, itemId, at: clock.now() });
  }

  function setAside(item, hold, baseTime) {
    hold.status = 'Reserved';
    item.status = 'set aside';
    item.reservedFor = hold.memberId;
    item.reservedUntil = baseTime + THREE_DAYS_MS;
    notify(hold.memberId, item.id);
  }

  function expireReservation(item, expiryTime) {
    const idx = item.queue.findIndex((h) => h.status === 'Reserved');
    if (idx === -1) {
      item.status = 'available';
      item.reservedFor = null;
      item.reservedUntil = null;
      return;
    }

    const expiredHold = item.queue[idx];
    expiredHold.status = 'Expired';
    item.queue.splice(idx, 1);
    item.reservedFor = null;
    item.reservedUntil = null;

    if (item.queue.length > 0) {
      const next = item.queue.find((h) => h.status === 'Queued') || item.queue[0];
      setAside(item, next, expiryTime);
    } else {
      item.status = 'available';
    }
  }

  function processDue() {
    const now = clock.now();
    for (const item of Object.values(items)) {
      while (
        item.status === 'set aside' &&
        item.reservedUntil !== null &&
        now >= item.reservedUntil
      ) {
        const expiryTime = item.reservedUntil;
        expireReservation(item, expiryTime);
      }
    }
  }

  function lend(itemId, memberId) {
    processDue();
    const item = getItem(itemId);
    if (!item || !isKnownMember(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.loan = { itemId: item.id, memberId };
      item.reservedFor = null;
      item.reservedUntil = null;
      return true;
    }

    if (item.status === 'set aside') {
      if (item.reservedFor !== memberId) return false;

      const idx = item.queue.findIndex(
        (h) => h.status === 'Reserved' && h.memberId === memberId
      );
      if (idx !== -1) {
        const hold = item.queue[idx];
        hold.status = 'Fulfilled';
        item.queue.splice(idx, 1);
      }

      item.status = 'lent';
      item.loan = { itemId: item.id, memberId };
      item.reservedFor = null;
      item.reservedUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    processDue();
    const item = getItem(itemId);
    if (!item || item.status !== 'lent') return;

    item.loan = null;

    if (item.queue.length > 0) {
      const first = item.queue.find((h) => h.status === 'Queued');
      if (first) {
        setAside(item, first, clock.now());
      } else {
        item.status = 'available';
        item.reservedFor = null;
        item.reservedUntil = null;
      }
    } else {
      item.status = 'available';
      item.reservedFor = null;
      item.reservedUntil = null;
    }
  }

  function placeHold(memberId, itemId) {
    processDue();

    if (typeof itemId !== 'string' || itemId.length === 0) return 400;

    const item = getItem(itemId);
    if (!item) return 404;

    if (!isKnownMember(memberId)) return 401;

    if (item.status !== 'lent') return 409;

    const duplicate = item.queue.some(
      (h) =>
        h.memberId === memberId &&
        (h.status === 'Queued' || h.status === 'Reserved')
    );
    if (duplicate) return 409;

    const maxPosition = item.queue.reduce((max, h) => Math.max(max, h.position), 0);
    const hold = {
      id: `hold-${++holdSeq}`,
      itemId: item.id,
      memberId,
      position: maxPosition + 1,
      status: 'Queued',
    };
    item.queue.push(hold);

    return 201;
  }

  function tick() {
    processDue();
  }

  function status(itemId) {
    processDue();
    const item = getItem(itemId);
    if (!item) return null;

    if (item.status === 'available') return 'available';
    if (item.status === 'lent') return 'lent';
    if (item.status === 'set aside') return 'set aside';
    return null;
  }

  function heldFor(itemId) {
    processDue();
    const item = getItem(itemId);
    if (!item) return null;
    return item.status === 'set aside' ? item.reservedFor : null;
  }

  function waiting(itemId) {
    processDue();
    const item = getItem(itemId);
    if (!item) return [];
    return item.queue
      .filter((h) => h.status === 'Queued')
      .map((h) => h.memberId);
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
