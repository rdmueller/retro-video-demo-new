export function create(clock) {
  const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, { id, state: 'available', borrower: null, setAsideFor: null, deadline: null });
  }

  const holds = [];   // all holds in order of acceptance
  let holdSeq = 0;
  const outbox = [];  // BR-11 notifications (member, item, deadline)
  const log = [];     // SUC-2 log of unknown items

  // BR-7: 23:59:59 UTC on the third calendar day after the given day
  function deadlineAfter(now) {
    const d = new Date(now);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59);
  }

  function nextWaiting(itemId) {
    return holds.find(h => h.itemId === itemId && h.state === 'Waiting') || null;
  }

  function activeHoldOf(itemId, memberId) {
    return holds.find(h =>
      h.itemId === itemId && h.memberId === memberId &&
      (h.state === 'Waiting' || h.state === 'Ready')) || null;
  }

  function setAside(item, hold, now) {
    hold.state = 'Ready';
    hold.deadline = deadlineAfter(now);
    item.state = 'set aside';
    item.setAsideFor = hold.memberId;
    item.deadline = hold.deadline;
    outbox.push({ memberId: hold.memberId, itemId: item.id, deadline: hold.deadline });
  }

  // SUC-3 / SUC-4 pre-step: apply every due expiry (BR-8, BR-9). Safe to run repeatedly.
  function sweep() {
    const now = clock.now();
    for (const item of items.values()) {
      if (item.state !== 'set aside' || item.deadline === null || now <= item.deadline) continue;

      const ready = holds.find(h => h.itemId === item.id && h.state === 'Ready');
      if (ready) ready.state = 'Expired';

      item.setAsideFor = null;
      item.deadline = null;

      const next = nextWaiting(item.id);
      if (next) {
        setAside(item, next, now);
      } else {
        item.state = 'available';
      }
    }
  }

  return {
    lend(itemId, memberId) {
      sweep();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'set aside' && item.setAsideFor === memberId) {
        const hold = holds.find(h =>
          h.itemId === itemId && h.memberId === memberId && h.state === 'Ready');
        if (hold) hold.state = 'Fulfilled';          // BR-12
        item.state = 'lent';
        item.borrower = memberId;
        item.setAsideFor = null;
        item.deadline = null;
        return true;
      }

      return false;                                   // lent, or set aside for someone else (BR-10)
    },

    giveBack(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) {
        log.push({ event: 'ItemReturned', itemId, reason: 'unknown item' });
        return;
      }
      if (item.state !== 'lent') return;              // BR-13

      const now = clock.now();
      item.borrower = null;
      const next = nextWaiting(itemId);
      if (next) {
        setAside(item, next, now);                    // BR-6, BR-7, BR-11
      } else {
        item.state = 'available';                     // BR-9
      }
    },

    placeHold(memberId, itemId) {
      sweep();
      if (!MEMBERS.has(memberId)) return 401;         // BR-4
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;     // BR-2
      if (item.state === 'lent' && item.borrower === memberId) return 409; // BR-3
      if (activeHoldOf(itemId, memberId)) return 409; // BR-3

      holds.push({
        id: ++holdSeq,
        itemId,
        memberId,
        createdAt: clock.now(),
        state: 'Waiting',
        deadline: null,
      });                                             // BR-1, BR-5 (acceptance order)
      return 201;
    },

    tick() {
      sweep();
    },

    status(itemId) {
      sweep();
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      sweep();
      const item = items.get(itemId);
      return item ? item.setAsideFor : null;
    },

    waiting(itemId) {
      sweep();
      const item = items.get(itemId);
      if (!item) return [];
      return holds
        .filter(h => h.itemId === itemId && h.state === 'Waiting' && h.memberId !== item.setAsideFor)
        .map(h => h.memberId);
    },
  };
}
