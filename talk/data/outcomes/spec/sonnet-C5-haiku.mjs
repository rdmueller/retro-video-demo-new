const HOLD_MS = 72 * 60 * 60 * 1000; // BR-6: three days, read as 72 hours (open question 1)
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEM_IDS = ['saw', 'drill'];

// The specification also describes cancelling a hold (BR-8, BR-11). The
// required interface has no cancel method, so it is not implemented here.

export function create(clock) {
  const items = new Map();
  for (const id of ITEM_IDS) {
    // queue: member ids of waiting holds, in the order they were accepted (BR-4)
    // ready: { memberId, expiresAt } while set aside, otherwise null
    items.set(id, { id, status: 'available', borrower: null, queue: [], ready: null });
  }

  // BR-13: notifications to be emailed by a mail service outside this module
  const outbox = [];

  // Sets the item aside for the first waiting hold (BR-5, BR-8), or makes it available (BR-9).
  function setAsideOrAvailable(item, now) {
    const nextMember = item.queue.shift();
    if (nextMember !== undefined) {
      const expiresAt = now + HOLD_MS; // BR-6
      item.status = 'set aside';
      item.ready = { memberId: nextMember, expiresAt };
      outbox.push({ memberId: nextMember, itemId: item.id, deadline: expiresAt }); // BR-13
    } else {
      item.status = 'available';
      item.ready = null;
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;
      const now = clock.now();

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.status === 'set aside') {
        // BR-10 and the deadline check: only the ready member, and only before the deadline
        const ready = item.ready;
        if (!ready || ready.memberId !== memberId || now >= ready.expiresAt) return false;
        item.ready = null;
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false; // lent: NOT_AVAILABLE
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return; // unknown or not lent: ignore (redelivery)
      const now = clock.now();
      item.borrower = null;
      setAsideOrAvailable(item, now);
    },

    placeHold(memberId, itemId) {
      if (!MEMBERS.has(memberId)) return 401; // BR-12
      const item = items.get(itemId);
      if (!item) return 404; // BR-2
      if (item.status === 'available') return 409; // BR-2: ITEM_AVAILABLE
      if (item.borrower === memberId) return 409; // BR-3: IS_BORROWER

      const now = clock.now();
      const hasReady =
        item.ready !== null &&
        item.ready.memberId === memberId &&
        now < item.ready.expiresAt;
      if (hasReady || item.queue.includes(memberId)) return 409; // BR-3: DUPLICATE_HOLD

      item.queue.push(memberId); // BR-1, BR-4
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) {
        if (item.status === 'set aside' && item.ready.expiresAt <= now) { // BR-7
          item.ready = null;
          setAsideOrAvailable(item, now); // BR-8, BR-9
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside' || !item.ready) return null;
      return item.ready.memberId;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item ? [...item.queue] : [];
    },
  };
}
