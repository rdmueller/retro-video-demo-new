export function create(clock) {
  const MEMBER_IDS = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { id: 'saw', status: 'available', loanMemberId: null, readyHold: null }],
    ['drill', { id: 'drill', status: 'available', loanMemberId: null, readyHold: null }],
  ]);
  const holds = [];
  let nextHoldSeq = 1;

  function now() {
    return clock.now();
  }

  function deadlineFor(readyAt) {
    const d = new Date(readyAt);
    return Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate() + 3,
      23,
      59,
      59,
      999
    );
  }

  function isActive(hold) {
    return hold.status === 'waiting' || hold.status === 'ready';
  }

  function waitingHolds(itemId) {
    return holds
      .filter((hold) => hold.itemId === itemId && hold.status === 'waiting')
      .sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);
  }

  function activeHoldFor(itemId, memberId) {
    return holds.find(
      (hold) =>
        hold.itemId === itemId &&
        hold.memberId === memberId &&
        isActive(hold)
    );
  }

  function promote(hold, item, at) {
    hold.status = 'ready';
    hold.readyAt = at;
    hold.expiresAt = deadlineFor(at);
    hold.closedAt = null;
    hold.closeReason = null;
    item.readyHold = hold;
    item.status = 'set aside';
    item.loanMemberId = null;
  }

  function expireDue(itemId, at) {
    const item = items.get(itemId);
    if (!item || item.status !== 'set aside') return;

    const ready = item.readyHold;
    if (!ready || ready.status !== 'ready') return;
    if (at <= ready.expiresAt) return;

    ready.status = 'expired';
    ready.closedAt = at;
    ready.closeReason = 'expired';
    item.readyHold = null;

    const next = waitingHolds(itemId)[0];
    if (next) {
      promote(next, item, at);
    } else {
      item.status = 'available';
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !MEMBER_IDS.has(memberId)) return false;

    const at = now();
    expireDue(itemId, at);

    if (item.status === 'available') {
      item.status = 'lent';
      item.loanMemberId = memberId;
      item.readyHold = null;
      return true;
    }

    if (item.status === 'set aside') {
      const ready = item.readyHold;
      if (ready && ready.status === 'ready' && ready.memberId === memberId) {
        ready.status = 'fulfilled';
        ready.closedAt = at;
        ready.closeReason = 'fulfilled';
        item.readyHold = null;
        item.status = 'lent';
        item.loanMemberId = memberId;
        return true;
      }
      return false;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    const at = now();
    item.loanMemberId = null;

    const next = waitingHolds(itemId)[0];
    if (next) {
      promote(next, item, at);
    } else {
      item.status = 'available';
      item.readyHold = null;
    }
  }

  function placeHold(memberId, itemId) {
    if (!MEMBER_IDS.has(memberId)) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    const at = now();
    expireDue(itemId, at);

    if (item.status !== 'lent' && item.status !== 'set aside') {
      return 409;
    }

    if (item.status === 'lent' && item.loanMemberId === memberId) {
      return 409;
    }

    if (activeHoldFor(itemId, memberId)) {
      return 409;
    }

    const seq = nextHoldSeq++;
    holds.push({
      id: `h_${seq}`,
      seq,
      itemId,
      memberId,
      status: 'waiting',
      createdAt: at,
      readyAt: null,
      expiresAt: null,
      closedAt: null,
      closeReason: null,
    });

    return 201;
  }

  function tick() {
    const at = now();
    for (const itemId of items.keys()) {
      expireDue(itemId, at);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item || item.status !== 'set aside') return null;
    const ready = item.readyHold;
    return ready && ready.status === 'ready' ? ready.memberId : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item || item.status === 'available') return [];
    return waitingHolds(itemId).map((hold) => hold.memberId);
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting,
  };
}
