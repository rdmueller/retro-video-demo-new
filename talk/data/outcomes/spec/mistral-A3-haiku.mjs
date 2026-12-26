const HOLD_MS = 72 * 60 * 60 * 1000;
const MAX_QUEUE = 10;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // item: { borrower: memberId | null, queue: [{ memberId, status, reservedAt, expiresAt }] }
  // queue is in FIFO order; a RESERVED hold, when present, is always at the head.
  const items = new Map();
  for (const id of ITEMS) {
    items.set(id, { borrower: null, queue: [] });
  }

  const isMember = (memberId) => MEMBERS.includes(memberId);

  const promote = (hold, now) => {
    hold.status = 'RESERVED';
    hold.reservedAt = now;
    hold.expiresAt = now + HOLD_MS;
  };

  const statusOf = (item) => {
    if (item.borrower !== null) return 'lent';
    const head = item.queue[0];
    if (head && head.status === 'RESERVED') return 'set aside';
    return 'available';
  };

  // R3: expire reservations whose time has passed, then promote or free the item.
  const expire = () => {
    const now = clock.now();
    for (const item of items.values()) {
      const head = item.queue[0];
      if (!head || head.status !== 'RESERVED' || !(head.expiresAt < now)) continue;
      item.queue.shift(); // EXPIRED
      const next = item.queue[0];
      if (next) promote(next, now);
    }
  };

  return {
    lend(itemId, memberId) {
      expire();
      const item = items.get(itemId);
      if (!item || !isMember(memberId)) return false;

      const st = statusOf(item);
      if (st === 'available') {
        item.borrower = memberId;
        return true;
      }
      // R4: the member the item is set aside for collects it.
      if (st === 'set aside' && item.queue[0].memberId === memberId) {
        item.queue.shift(); // FULFILLED
        item.borrower = memberId;
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      expire();
      const item = items.get(itemId);
      if (!item || item.borrower === null) return;

      item.borrower = null;
      // R2: reserve for head of queue, if any.
      const next = item.queue[0];
      if (next) promote(next, clock.now());
    },

    placeHold(memberId, itemId) {
      expire();
      const item = items.get(itemId);
      if (!item) return 404;
      if (!isMember(memberId)) return 401;
      if (item.queue.some((h) => h.memberId === memberId)) return 409;
      if (item.borrower === memberId) return 422; // R6: cannot hold what they possess
      if (statusOf(item) !== 'lent') return 422;  // R1: item must be LOANED
      if (item.queue.length >= MAX_QUEUE) return 422;

      item.queue.push({
        memberId,
        status: 'QUEUED',
        reservedAt: null,
        expiresAt: null,
      });
      return 201;
    },

    tick() {
      expire();
    },

    status(itemId) {
      expire();
      const item = items.get(itemId);
      if (!item) return null;
      return statusOf(item);
    },

    heldFor(itemId) {
      expire();
      const item = items.get(itemId);
      if (!item) return null;
      const head = item.queue[0];
      return head && head.status === 'RESERVED' ? head.memberId : null;
    },

    waiting(itemId) {
      expire();
      const item = items.get(itemId);
      if (!item) return [];
      return item.queue
        .filter((h) => h.status === 'QUEUED')
        .map((h) => h.memberId);
    },
  };
}
