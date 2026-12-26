const HOLD_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const makeItem = () => ({
    state: 'available',
    borrower: null,
    queue: [],
    reservation: null
  });
  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()]
  ]);
  let nextSequence = 1;

  function makeAvailable(item) {
    item.state = 'available';
    item.borrower = null;
    item.reservation = null;
  }

  function reserveHead(item, startTime) {
    item.state = 'set aside';
    item.borrower = null;
    item.reservation = {
      memberId: item.queue[0].memberId,
      expiresAt: startTime + HOLD_WINDOW_MS
    };
  }

  function expireReservation(item, now) {
    item.queue.shift();
    item.reservation = null;

    if (item.queue.length === 0) {
      makeAvailable(item);
    } else {
      reserveHead(item, now);
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state !== 'set aside' || item.reservation === null) {
        return false;
      }

      if (item.reservation.memberId !== memberId) return false;
      if (clock.now() >= item.reservation.expiresAt) return false;

      item.queue.shift();
      item.reservation = null;
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      item.borrower = null;
      if (item.queue.length === 0) {
        makeAvailable(item);
      } else {
        reserveHead(item, clock.now());
      }
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return 404;
      if (item.state !== 'lent') return 409;
      if (item.queue.some(hold => hold.memberId === memberId)) return 409;

      item.queue.push({
        memberId,
        placedAt: clock.now(),
        sequence: nextSequence++
      });
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (
          item.state === 'set aside' &&
          item.reservation !== null &&
          item.reservation.expiresAt <= now
        ) {
          expireReservation(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.state === 'set aside' && item.reservation !== null
        ? item.reservation.memberId
        : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      const holds = item.state === 'set aside'
        ? item.queue.slice(1)
        : item.queue;
      return holds.map(hold => hold.memberId);
    }
  };
}
