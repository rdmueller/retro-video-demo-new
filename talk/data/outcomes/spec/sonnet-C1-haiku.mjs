const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { status: 'available', borrower: null, holds: [] });
  }
  const emails = []; // notification channel (A6), kept internally

  const knownMember = (id) => MEMBERS.includes(id);
  const openHolds = (item) => item.holds.filter((h) => h.status === 'waiting' || h.status === 'ready');
  const waitingOf = (item) => item.holds.filter((h) => h.status === 'waiting');
  const readyOf = (item) => item.holds.find((h) => h.status === 'ready') ?? null;

  // BR-10: 23:59:59 UTC on the third calendar day after the set-aside day
  function pickupDeadline(ms) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59);
  }

  // BR-5 / BR-6 / BR-9: set aside for the first waiting member, or mark available
  function setAsideOrAvailable(id, item, atMs) {
    const next = waitingOf(item)[0];
    if (next) {
      next.status = 'ready';
      next.pickupUntil = pickupDeadline(atMs);
      item.status = 'set aside';
      emails.push({ to: next.memberId, itemId: id, pickupUntil: next.pickupUntil }); // BR-11
    } else {
      item.status = 'available';
    }
  }

  // BR-8 / BR-9: expire holds whose deadline has passed; idempotent
  function settle() {
    for (const [id, item] of items) {
      while (item.status === 'set aside') {
        const ready = readyOf(item);
        if (!ready || clock.now() <= ready.pickupUntil) break;
        ready.status = 'expired'; // A4: expired member leaves the queue
        setAsideOrAvailable(id, item, ready.pickupUntil);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = items.get(itemId);
      if (!item || !knownMember(memberId)) return false;
      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }
      if (item.status === 'set aside') {
        const ready = readyOf(item);
        if (ready.memberId !== memberId) return false; // BR-7
        ready.status = 'fulfilled'; // BR-12
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return; // BR-15
      item.borrower = null;
      setAsideOrAvailable(itemId, item, clock.now());
    },

    placeHold(memberId, itemId) {
      settle();
      if (!knownMember(memberId)) return 401; // BR-13
      const item = items.get(itemId);
      if (!item) return 404; // BR-14
      if (item.status === 'available') return 409; // BR-2
      if (openHolds(item).some((h) => h.memberId === memberId)) return 409; // BR-3
      if (item.status === 'lent' && item.borrower === memberId) return 409; // BR-4
      item.holds.push({ memberId, status: 'waiting', pickupUntil: null }); // BR-1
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
      if (!item || item.status !== 'set aside') return null;
      return readyOf(item).memberId;
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      return item ? waitingOf(item).map((h) => h.memberId) : [];
    },
  };
}
