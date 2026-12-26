const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      status: 'available',
      borrower: null,
      queue: [],
      setAside: null,
    });
  }

  const now = () => clock.now();

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBER_IDS.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        item.setAside = null;
        return true;
      }

      if (item.status === 'set aside' && item.setAside) {
        if (item.setAside.memberId !== memberId) return false;
        if (now() >= item.setAside.deadline) return false;

        const index = item.queue.indexOf(memberId);
        if (index !== -1) item.queue.splice(index, 1);

        item.status = 'lent';
        item.borrower = memberId;
        item.setAside = null;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;

      item.borrower = null;

      if (item.queue.length === 0) {
        item.status = 'available';
        item.setAside = null;
        return;
      }

      const holder = item.queue[0];
      item.status = 'set aside';
      item.setAside = {
        memberId: holder,
        deadline: now() + THREE_DAYS_MS,
      };
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !MEMBER_IDS.has(memberId)) return 404;

      if (item.status !== 'lent') return 409;
      if (item.borrower === memberId) return 409;
      if (item.queue.includes(memberId)) return 409;

      item.queue.push(memberId);
      return 201;
    },

    tick() {
      const current = now();

      for (const item of items.values()) {
        if (
          item.status === 'set aside' &&
          item.setAside &&
          current >= item.setAside.deadline
        ) {
          const expiredMember = item.setAside.memberId;
          const index = item.queue.indexOf(expiredMember);
          if (index !== -1) item.queue.splice(index, 1);

          if (item.queue.length === 0) {
            item.status = 'available';
            item.setAside = null;
            item.borrower = null;
          } else {
            const nextMember = item.queue[0];
            item.status = 'set aside';
            item.setAside = {
              memberId: nextMember,
              deadline: current + THREE_DAYS_MS,
            };
            item.borrower = null;
          }
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : undefined;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== 'set aside' || !item.setAside) return null;
      return item.setAside.memberId;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      if (item.status === 'set aside' && item.setAside) {
        return item.queue.filter(
          (memberId) => memberId !== item.setAside.memberId
        );
      }

      return item.queue.slice();
    },
  };
}
