const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { status: 'available', borrower: null, queue: [], deadline: null });
  }

  const isMember = (memberId) => MEMBERS.includes(memberId);

  // Pickup deadline: 23:59:59 UTC on the third calendar day after the day of set-aside.
  function setAside(item, atMs) {
    const d = new Date(atMs);
    item.status = 'set aside';
    item.deadline = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59);
  }

  // Applies everything that has become due. A missed pickup passes the item on
  // at the moment the deadline expired, so the next deadline is counted from then.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.status === 'set aside' && now >= item.deadline + 1000) {
        const handoff = item.deadline + 1000;
        item.queue.shift();
        if (item.queue.length > 0) {
          setAside(item, handoff);
        } else {
          item.status = 'available';
          item.deadline = null;
        }
      }
    }
  }

  function lend(itemId, memberId) {
    settle();
    const item = items.get(itemId);
    if (!item || !isMember(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.status === 'set aside' && item.queue[0] === memberId) {
      item.queue.shift();
      item.status = 'lent';
      item.borrower = memberId;
      item.deadline = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    settle();
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    item.borrower = null;
    if (item.queue.length === 0) {
      item.status = 'available';
      item.deadline = null;
    } else {
      setAside(item, clock.now());
    }
  }

  function placeHold(memberId, itemId) {
    settle();
    if (!isMember(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    if (item.status === 'available') return 409; // item-available
    if (item.status === 'lent' && item.borrower === memberId) return 409; // already-borrowing
    if (item.queue.includes(memberId)) return 409; // already-held

    item.queue.push(memberId);
    return 201;
  }

  // Cancellation (R8) and notification emails (R5, R12) are not part of the
  // required interface, so they are not implemented here.

  return {
    lend,
    giveBack,
    placeHold,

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
      return item.queue[0];
    },

    waiting(itemId) {
      settle();
      const item = items.get(itemId);
      if (!item) return [];
      return item.status === 'set aside' ? item.queue.slice(1) : item.queue.slice();
    },
  };
}
