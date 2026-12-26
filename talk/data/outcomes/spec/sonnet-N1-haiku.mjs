const HOLD_MS = 72 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // Per item: status, borrower, queue of open holds (member ids, in order), and pickup deadline.
  // While an item is 'set aside', queue[0] is the member it is set aside for.
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { status: 'available', borrower: null, queue: [], deadline: null });
  }

  // Outgoing member notifications (email). Not exposed through the interface.
  const outbox = [];

  function setAside(itemId, item, now) {
    item.status = 'set aside';
    item.deadline = now + HOLD_MS;
    outbox.push({ to: item.queue[0], itemId, pickupDeadline: item.deadline });
  }

  // Applies every change that has become due at the current time.
  function sweep() {
    const now = clock.now();
    for (const [itemId, item] of items) {
      while (item.status === 'set aside' && now >= item.deadline) {
        item.queue.shift(); // the hold expires and leaves the queue
        if (item.queue.length > 0) {
          setAside(itemId, item, now); // new deadline is in the future, so the loop ends
        } else {
          item.status = 'available';
          item.deadline = null;
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !MEMBERS.includes(memberId)) return false;
      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }
      if (item.status === 'set aside' && item.queue[0] === memberId) {
        item.queue.shift(); // the hold is collected and closed
        item.status = 'lent';
        item.borrower = memberId;
        item.deadline = null;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;
      item.borrower = null;
      if (item.queue.length > 0) {
        setAside(itemId, item, clock.now());
      } else {
        item.status = 'available';
      }
    },

    placeHold(memberId, itemId) {
      sweep();
      if (!MEMBERS.includes(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status === 'available') return 409; // ITEM_AVAILABLE
      if (item.borrower === memberId) return 409; // ALREADY_BORROWED
      if (item.queue.includes(memberId)) return 409; // ALREADY_HELD
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      sweep();
    },

    status(itemId) {
      sweep();
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside') return null;
      return item.queue[0];
    },

    waiting(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.slice(item.status === 'set aside' ? 1 : 0);
    },
  };
}
