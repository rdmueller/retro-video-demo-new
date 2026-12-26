const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;

const KNOWN_MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const KNOWN_ITEMS = ['saw', 'drill'];

export function create(clock) {
  const items = new Map();
  const notifications = [];

  for (const itemId of KNOWN_ITEMS) {
    items.set(itemId, {
      status: 'available',
      lentTo: null,
      queue: [],
      reservation: null,
    });
  }

  function notify(memberId, type, itemId, extra = {}) {
    notifications.push({ memberId, type, itemId, ...extra });
  }

  function getItem(itemId) {
    return items.get(itemId) || null;
  }

  function isKnownMember(memberId) {
    return KNOWN_MEMBERS.has(memberId);
  }

  function lend(itemId, memberId) {
    const item = getItem(itemId);
    if (!item || !isKnownMember(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.lentTo = memberId;
      item.reservation = null;
      return true;
    }

    if (
      item.status === 'reserved' &&
      item.reservation &&
      item.reservation.memberId === memberId
    ) {
      item.status = 'lent';
      item.lentTo = memberId;
      item.reservation = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = getItem(itemId);
    if (!item || item.status !== 'lent') return;

    item.lentTo = null;

    if (item.queue.length > 0) {
      const memberId = item.queue.shift();
      const now = clock.now();
      item.status = 'reserved';
      item.reservation = {
        memberId,
        reservedAt: now,
        expiresAt: now + THREE_DAYS,
      };
      notify(memberId, 'RESERVED', itemId, {
        expiresAt: item.reservation.expiresAt,
      });
    } else {
      item.status = 'available';
      item.reservation = null;
    }
  }

  function placeHold(memberId, itemId) {
    if (!isKnownMember(memberId)) return 401;

    const item = getItem(itemId);
    if (!item) return 404;

    if (item.status === 'available') return 409;

    if (item.status === 'lent' || item.status === 'reserved') {
      if (
        item.reservation &&
        item.reservation.memberId === memberId
      ) {
        return 409;
      }

      if (item.queue.includes(memberId)) return 409;

      item.queue.push(memberId);
      return 201;
    }

    return 409;
  }

  function tick() {
    const now = clock.now();

    for (const [itemId, item] of items) {
      if (item.status !== 'reserved' || !item.reservation) continue;
      if (now < item.reservation.expiresAt) continue;

      const expiredMember = item.reservation.memberId;
      notify(expiredMember, 'EXPIRED', itemId);

      if (item.queue.length > 0) {
        const nextMember = item.queue.shift();
        item.status = 'reserved';
        item.reservation = {
          memberId: nextMember,
          reservedAt: now,
          expiresAt: now + THREE_DAYS,
        };
        notify(nextMember, 'RESERVED', itemId, {
          expiresAt: item.reservation.expiresAt,
        });
      } else {
        item.status = 'available';
        item.reservation = null;
        item.lentTo = null;
      }
    }
  }

  function status(itemId) {
    const item = getItem(itemId);
    if (!item) return null;
    return item.status === 'reserved' ? 'set aside' : item.status;
  }

  function heldFor(itemId) {
    const item = getItem(itemId);
    if (!item || item.status !== 'reserved' || !item.reservation) return null;
    return item.reservation.memberId;
  }

  function waiting(itemId) {
    const item = getItem(itemId);
    if (!item) return [];
    return item.queue.slice();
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
