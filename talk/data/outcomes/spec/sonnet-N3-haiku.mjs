const DAY_MS = 86400000;
const PICKUP_DAYS = 3;
const ITEMS = ['saw', 'drill'];

function dayOf(ms) {
  return Math.floor(ms / DAY_MS);
}

function dayString(day) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function create(clock) {
  const items = new Map();
  // R4: notifications. Delivery belongs to the messaging system (A5).
  const outbox = [];

  for (const id of ITEMS) {
    items.set(id, {
      status: 'available',   // 'available' | 'lent' | 'set aside'
      borrower: null,        // member id while lent
      ready: null,           // { memberId, pickupDay } while set aside
      waiting: [],           // member ids, first come first served
    });
  }

  // Makes the next waiting hold ready, based on the given day (days since epoch, UTC).
  function promote(item, baseDay) {
    if (item.waiting.length === 0) {
      item.ready = null;
      item.status = 'available';
      return;
    }
    const memberId = item.waiting.shift();
    const pickupDay = baseDay + PICKUP_DAYS; // A2: until 23:59 on the third day after
    item.ready = { memberId, pickupDay };
    item.status = 'set aside';
    outbox.push({ to: memberId, type: 'ready', pickupUntil: dayString(pickupDay) });
  }

  // Applies every time-based transition that has become due.
  // The hold expires when the day after pickupUntil begins (A3).
  // The next hold's window starts on the day the previous one expired (matches the spec example).
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.ready && now >= (item.ready.pickupDay + 1) * DAY_MS) {
        const expiredBoundaryDay = item.ready.pickupDay + 1;
        item.ready = null;
        promote(item, expiredBoundaryDay);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      // R5: while set aside, lend only to the member with the ready hold.
      if (item.status === 'set aside' && item.ready.memberId === memberId) {
        item.ready = null;          // UC-2 step 4: hold fulfilled
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.borrower = null;
      // R3: set the item aside for the first waiting hold, or make it available (R7-like path).
      promote(item, dayOf(clock.now()));
    },

    placeHold(memberId, itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return 404;

      // R2 extensions 2a, 2b, 2c
      if (item.status === 'available') return 409;                       // item-available
      if (item.status === 'lent' && item.borrower === memberId) return 409; // already-borrowed
      if ((item.ready && item.ready.memberId === memberId) ||
          item.waiting.includes(memberId)) return 409;                    // duplicate-hold

      // R1: append to the end of the queue.
      item.waiting.push(memberId);
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      settle();
      const item = items.get(itemId);
      return item && item.ready ? item.ready.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? [...item.waiting] : [];
    },
  };
}
