const HOLD_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const KNOWN_ITEMS = ['saw', 'drill'];
const KNOWN_MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();
  for (const id of KNOWN_ITEMS) {
    items.set(id, {
      id,
      status: 'available',
      borrower: null,
      holds: [],
      reservation: null,
    });
  }

  let nextHoldId = 1;

  function processDue(now) {
    for (const item of items.values()) {
      if (item.status !== 'set aside' || !item.reservation) continue;

      while (item.reservation && now >= item.reservation.expiresAt) {
        const expired = item.reservation;
        const index = item.holds.findIndex(h => h.holdId === expired.holdId);
        if (index !== -1) item.holds.splice(index, 1);

        item.reservation = null;

        if (item.holds.length > 0) {
          const next = item.holds[0];
          item.reservation = {
            memberId: next.memberId,
            holdId: next.holdId,
            expiresAt: expired.expiresAt + HOLD_WINDOW_MS,
          };
        } else {
          item.status = 'available';
          break;
        }
      }
    }
  }

  function lend(itemId, memberId) {
    processDue(clock.now());
    const item = items.get(itemId);
    if (!item || !KNOWN_MEMBERS.has(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      item.reservation = null;
      return true;
    }

    if (item.status === 'lent') return false;

    if (item.status === 'set aside') {
      if (!item.reservation || item.reservation.memberId !== memberId) return false;

      const index = item.holds.findIndex(h => h.holdId === item.reservation.holdId);
      if (index !== -1) item.holds.splice(index, 1);

      item.reservation = null;
      item.status = 'lent';
      item.borrower = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    processDue(clock.now());
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.borrower = null;

    if (item.holds.length > 0) {
      const head = item.holds[0];
      item.status = 'set aside';
      item.reservation = {
        memberId: head.memberId,
        holdId: head.holdId,
        expiresAt: clock.now() + HOLD_WINDOW_MS,
      };
    } else {
      item.status = 'available';
      item.reservation = null;
    }
  }

  function placeHold(memberId, itemId) {
    processDue(clock.now());
    const item = items.get(itemId);
    if (!item || !KNOWN_MEMBERS.has(memberId)) return 404;

    if (item.holds.some(h => h.memberId === memberId)) return 409;

    if (item.status !== 'lent') return 409;

    item.holds.push({
      holdId: nextHoldId++,
      memberId,
      placedAt: clock.now(),
    });

    return 201;
  }

  function tick() {
    processDue(clock.now());
  }

  function status(itemId) {
    processDue(clock.now());
    const item = items.get(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    processDue(clock.now());
    const item = items.get(itemId);
    if (!item || item.status !== 'set aside' || !item.reservation) return null;
    return item.reservation.memberId;
  }

  function waiting(itemId) {
    processDue(clock.now());
    const item = items.get(itemId);
    if (!item) return [];

    const reservedHoldId = item.reservation ? item.reservation.holdId : null;
    return item.holds
      .filter(h => h.holdId !== reservedHoldId)
      .map(h => h.memberId);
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
