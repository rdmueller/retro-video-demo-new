const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = new Set(['ann', 'ben', 'cem', 'dia']);
const STATUS_LABEL = { available: 'available', lent: 'lent', setAside: 'set aside' };

// Collect-by time: 23:59:59.999 UTC on the third calendar day after the given time (A1).
function collectByFrom(ms) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 3, 23, 59, 59, 999);
}

// Mail transport is not part of the interface. A host may provide
// globalThis.libraryMailTransport(mail), returning false on failure.
// Without it, mail counts as sent.
function send(mail) {
  const transport = globalThis.libraryMailTransport;
  if (typeof transport !== 'function') return true;
  try {
    return transport(mail) !== false;
  } catch {
    return false;
  }
}

export function create(clock) {
  const now = () => clock.now();

  // Each item: state is 'available' | 'lent' | 'setAside'.
  // queue holds the active holds in order. When an item is set aside,
  // the set-aside hold is always queue[0].
  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, { id, state: 'available', borrower: null, queue: [] });
  }

  let nextHoldId = 1;
  const outbox = [];

  function deliver() {
    for (const mail of outbox.splice(0)) {
      // Drop mail for holds that are no longer set aside.
      if (mail.hold.state !== 'setAside') continue;
      if (!send(mail)) outbox.push(mail); // retry later, collect-by time unchanged (BR-16)
    }
  }

  function notify(item, hold) {
    outbox.push({
      to: hold.memberId,
      itemId: item.id,
      holdId: hold.id,
      collectBy: hold.collectBy,
      text: `Your hold on ${item.id} is ready. Collect it by ${new Date(hold.collectBy).toISOString()}.`,
      hold,
    });
    deliver();
  }

  function setAside(item, hold) {
    hold.state = 'setAside';
    hold.collectBy = collectByFrom(now());
    item.state = 'setAside';
    notify(item, hold);
  }

  function expire(item) {
    item.queue.shift().state = 'expired';
    if (item.queue.length > 0) {
      setAside(item, item.queue[0]);
    } else {
      item.state = 'available';
    }
  }

  function settle(item) {
    while (item.state === 'setAside' && now() > item.queue[0].collectBy) {
      expire(item);
    }
  }

  function settleAll() {
    for (const item of items.values()) settle(item);
    deliver();
  }

  return {
    lend(itemId, memberId) {
      settleAll();
      const item = items.get(itemId);
      if (!item || !MEMBER_IDS.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
      if (item.state === 'setAside' && item.queue[0].memberId === memberId) {
        item.queue.shift().state = 'fulfilled';
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      settleAll();
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return; // not lent: no change (BR-17)

      item.borrower = null;
      const next = item.queue[0];
      if (next) {
        setAside(item, next);
      } else {
        item.state = 'available';
      }
    },

    placeHold(memberId, itemId) {
      settleAll();
      if (!MEMBER_IDS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.borrower === memberId) return 409;
      if (item.queue.some((h) => h.memberId === memberId)) return 409;

      item.queue.push({
        id: nextHoldId++,
        memberId,
        createdAt: now(),
        state: 'waiting',
        collectBy: null,
      });
      return 201;
    },

    tick() {
      settleAll();
    },

    status(itemId) {
      settleAll();
      const item = items.get(itemId);
      return item ? STATUS_LABEL[item.state] : null;
    },

    heldFor(itemId) {
      settleAll();
      const item = items.get(itemId);
      return item && item.state === 'setAside' ? item.queue[0].memberId : null;
    },

    waiting(itemId) {
      settleAll();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue.filter((h) => h.state === 'waiting').map((h) => h.memberId);
    },
  };
}
