export function create(clock) {
  const items = new Map([
    ['saw', { id: 'saw', state: 'available', borrowerId: null }],
    ['drill', { id: 'drill', state: 'available', borrowerId: null }],
  ]);

  const members = new Map([
    ['ann', { id: 'ann', suspended: false }],
    ['ben', { id: 'ben', suspended: false }],
    ['cem', { id: 'cem', suspended: false }],
    ['dia', { id: 'dia', suspended: false }],
  ]);

  const holds = [];
  let nextHoldSequence = 0;

  function now() {
    return Number(clock.now());
  }

  function isActive(hold) {
    return hold.status === 'waiting' || hold.status === 'ready';
  }

  function compareHolds(a, b) {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.sequence - b.sequence;
  }

  function computeExpiresAt(readyAt) {
    const d = new Date(readyAt);
    d.setUTCDate(d.getUTCDate() + 3);
    d.setUTCHours(23, 59, 59, 0);
    return d.getTime();
  }

  function hasActiveHold(memberId, itemId) {
    return holds.some(
      (h) => h.itemId === itemId && h.memberId === memberId && isActive(h)
    );
  }

  function hasWaitingHold(itemId) {
    return holds.some((h) => h.itemId === itemId && h.status === 'waiting');
  }

  function findReadyHold(itemId) {
    return holds.find((h) => h.itemId === itemId && h.status === 'ready') || null;
  }

  function isEligible(hold) {
    const member = members.get(hold.memberId);
    const item = items.get(hold.itemId);

    if (!member || !item || member.suspended) return false;
    if (item.state === 'lent' && item.borrowerId === hold.memberId) return false;

    return true;
  }

  function promoteNext(itemId, at) {
    const item = items.get(itemId);
    if (!item) return null;

    while (true) {
      const candidates = holds
        .filter((h) => h.itemId === itemId && h.status === 'waiting')
        .sort(compareHolds);

      if (candidates.length === 0) {
        if (item.state !== 'lent') {
          item.state = 'available';
          item.borrowerId = null;
        }
        return null;
      }

      const next = candidates[0];

      if (!isEligible(next)) {
        next.status = 'cancelled';
        next.closedAt = at;
        next.cancelReason = 'ineligible';
        continue;
      }

      next.status = 'ready';
      next.readyAt = at;
      next.expiresAt = computeExpiresAt(at);

      if (item.state !== 'lent') {
        item.state = 'set aside';
        item.borrowerId = null;
      }

      return next;
    }
  }

  function expireReadyHold(hold, at) {
    hold.status = 'expired';
    hold.closedAt = at;

    const item = items.get(hold.itemId);
    if (item && item.state === 'set aside') {
      promoteNext(hold.itemId, at);
    }
  }

  function tick() {
    const at = now();
    const due = holds.filter(
      (h) =>
        h.status === 'ready' &&
        typeof h.expiresAt === 'number' &&
        h.expiresAt <= at
    );

    for (const hold of due) {
      if (hold.status === 'ready') {
        expireReadyHold(hold, at);
      }
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    const member = members.get(memberId);

    if (!item || !member || member.suspended) return false;

    const at = now();

    if (item.state === 'available') {
      const hasAnyActiveHold = holds.some(
        (h) => h.itemId === itemId && isActive(h)
      );
      if (hasAnyActiveHold) return false;

      item.state = 'lent';
      item.borrowerId = memberId;
      return true;
    }

    if (item.state === 'lent') {
      if (item.borrowerId !== memberId) return false;

      // A same-member lend acts as a renewal. It is refused while anyone waits.
      return !hasWaitingHold(itemId);
    }

    if (item.state === 'set aside') {
      const readyHold = findReadyHold(itemId);
      if (!readyHold || readyHold.memberId !== memberId) return false;

      // Checkout must fail if the pickup window has ended, even if tick() is late.
      if (
        typeof readyHold.expiresAt === 'number' &&
        readyHold.expiresAt <= at
      ) {
        return false;
      }

      readyHold.status = 'collected';
      readyHold.closedAt = at;

      item.state = 'lent';
      item.borrowerId = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    const at = now();
    item.borrowerId = null;
    item.state = 'available';
    promoteNext(itemId, at);
  }

  function placeHold(memberId, itemId) {
    const member = members.get(memberId);
    if (!member) return 401;

    const item = items.get(itemId);
    if (!item) return 404;

    if (member.suspended) return 403;

    const at = now();

    if (item.state === 'lent' && item.borrowerId === memberId) {
      return 409;
    }

    if (hasActiveHold(memberId, itemId)) {
      return 409;
    }

    if (item.state === 'available') {
      return 409;
    }

    if (item.state !== 'lent' && item.state !== 'set aside') {
      return 409;
    }

    nextHoldSequence += 1;

    holds.push({
      id: `h_${nextHoldSequence}`,
      sequence: nextHoldSequence,
      itemId,
      memberId,
      status: 'waiting',
      createdAt: at,
      readyAt: undefined,
      expiresAt: undefined,
      closedAt: undefined,
      cancelReason: undefined,
    });

    return 201;
  }

  function status(itemId) {
    const item = items.get(itemId);
    return item ? item.state : undefined;
  }

  function heldFor(itemId) {
    const readyHold = findReadyHold(itemId);
    return readyHold ? readyHold.memberId : null;
  }

  function waiting(itemId) {
    return holds
      .filter((h) => h.itemId === itemId && h.status === 'waiting')
      .sort(compareHolds)
      .map((h) => h.memberId);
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
