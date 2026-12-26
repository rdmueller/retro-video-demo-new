const DAY_MS = 86400000;
const HOLD_LIMIT = 5;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  let seq = 0;
  const items = new Map([
    ['saw', { status: 'available', borrower: null }],
    ['drill', { status: 'available', borrower: null }],
  ]);
  const holds = [];

  // Set aside on day D (UTC): pickup until 23:59:59 on day D+3.
  const deadlineFor = (now) => (Math.floor(now / DAY_MS) + 4) * DAY_MS - 1;

  const isActive = (h) => h.status === 'waiting' || h.status === 'ready';

  function waitingOf(itemId) {
    return holds
      .filter((h) => h.itemId === itemId && h.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);
  }

  function readyOf(itemId) {
    return holds.find((h) => h.itemId === itemId && h.status === 'ready') || null;
  }

  // Item was returned or its ready hold ended: pass to the next waiting member, or make available.
  function passOn(itemId, now) {
    const item = items.get(itemId);
    const next = waitingOf(itemId)[0];
    if (next) {
      next.status = 'ready';
      next.readyAt = now;
      next.pickupDeadline = deadlineFor(now);
      item.status = 'set_aside';
    } else {
      item.status = 'available';
    }
    item.borrower = null;
  }

  function tick() {
    const now = clock.now();
    for (const h of holds) {
      if (h.status === 'ready' && now > h.pickupDeadline) {
        h.status = 'expired';
        passOn(h.itemId, now);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      tick();
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.status === 'set_aside') {
        const ready = readyOf(itemId);
        if (!ready || ready.memberId !== memberId) return false;
        ready.status = 'fulfilled';
        item.status = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      tick();
      const item = items.get(itemId);
      if (!item || item.status !== 'lent') return;
      passOn(itemId, clock.now());
    },

    placeHold(memberId, itemId) {
      tick();
      if (!MEMBERS.has(memberId)) return 401;
      const item = items.get(itemId);
      if (!item) return 404;
      if (item.status === 'available') return 409;
      if (item.borrower === memberId) return 409;
      if (holds.some((h) => h.itemId === itemId && h.memberId === memberId && isActive(h))) return 409;
      const activeCount = holds.filter((h) => h.memberId === memberId && isActive(h)).length;
      if (activeCount >= HOLD_LIMIT) return 409;

      seq += 1;
      holds.push({
        id: 'h_' + seq,
        seq,
        itemId,
        memberId,
        status: 'waiting',
        createdAt: clock.now(),
        readyAt: undefined,
        pickupDeadline: undefined,
      });
      return 201;
    },

    tick() {
      tick();
    },

    status(itemId) {
      tick();
      const item = items.get(itemId);
      if (!item) return null;
      return item.status === 'set_aside' ? 'set aside' : item.status;
    },

    heldFor(itemId) {
      tick();
      const ready = readyOf(itemId);
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      tick();
      return waitingOf(itemId).map((h) => h.memberId);
    },
  };
}
