const DAY = 24 * 60 * 60 * 1000;
const WINDOW = 3 * DAY;
const ITEMS = new Set(['saw', 'drill']);
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { lentTo: null, queue: [], setAside: null });
  }
  const notices = [];

  const notify = (memberId, itemId, text) => {
    notices.push({ memberId, itemId, text, at: clock.now() });
  };

  const setAsideFor = (itemId, item, memberId, deadline) => {
    item.setAside = { memberId, deadline };
    notify(memberId, itemId, `ready for pickup until ${new Date(deadline).toISOString()}`);
  };

  // Process everything that has become due. Runs before every operation.
  const advance = () => {
    const now = clock.now();
    for (const [itemId, item] of items) {
      while (item.setAside && now >= item.setAside.deadline) {
        const expired = item.setAside.memberId;
        const expiredDeadline = item.setAside.deadline;
        item.queue = item.queue.filter((m) => m !== expired);
        item.setAside = null;
        notify(expired, itemId, 'pickup window expired');
        if (item.queue.length > 0) {
          setAsideFor(itemId, item, item.queue[0], expiredDeadline + WINDOW);
        }
      }
    }
  };

  return {
    lend(itemId, memberId) {
      advance();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;
      if (item.lentTo) return false;
      if (item.setAside) {
        if (item.setAside.memberId !== memberId) return false;
        item.queue = item.queue.filter((m) => m !== memberId);
        item.setAside = null;
      }
      item.lentTo = memberId;
      return true;
    },

    giveBack(itemId) {
      advance();
      const item = items.get(itemId);
      if (!item || !item.lentTo) return;
      item.lentTo = null;
      if (item.queue.length > 0) {
        setAsideFor(itemId, item, item.queue[0], clock.now() + WINDOW);
      }
    },

    placeHold(memberId, itemId) {
      advance();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return 404;
      // ITEM_NOT_ON_LOAN
      if (!item.lentTo) return 409;
      // DUPLICATE_HOLD: already in the queue, or already holding the item
      if (item.lentTo === memberId || item.queue.includes(memberId)) return 409;
      item.queue.push(memberId);
      return 201;
    },

    tick() {
      advance();
    },

    status(itemId) {
      advance();
      const item = items.get(itemId);
      if (!item) return null;
      if (item.lentTo) return 'lent';
      if (item.setAside) return 'set aside';
      return 'available';
    },

    heldFor(itemId) {
      advance();
      const item = items.get(itemId);
      if (!item || !item.setAside) return null;
      return item.setAside.memberId;
    },

    waiting(itemId) {
      advance();
      const item = items.get(itemId);
      if (!item) return [];
      const holder = item.setAside ? item.setAside.memberId : null;
      return item.queue.filter((m) => m !== holder);
    },
  };
}
