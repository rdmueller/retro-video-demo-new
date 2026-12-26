const HOLD_TTL = 72 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map([
    ['saw', { status: 'available', loanMember: null, queued: [], reserved: null }],
    ['drill', { status: 'available', loanMember: null, queued: [], reserved: null }],
  ]);

  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  let nextHoldId = 1;

  function nowMs() {
    return clock.now();
  }

  function rerank(item) {
    for (let i = 0; i < item.queued.length; i++) {
      item.queued[i].position = i + 1;
    }
  }

  function promote(item, now) {
    const hold = item.queued.shift();
    if (!hold) return false;

    item.reserved = {
      id: hold.id,
      memberId: hold.memberId,
      status: 'RESERVED',
      createdAt: hold.createdAt,
      reservedAt: now,
      expiresAt: now + HOLD_TTL,
    };
    item.status = 'set aside';
    rerank(item);
    return true;
  }

  function expireDue() {
    const now = nowMs();

    for (const item of items.values()) {
      if (
        item.status === 'set aside' &&
        item.reserved &&
        item.reserved.expiresAt < now
      ) {
        item.reserved = null;

        if (item.queued.length > 0) {
          promote(item, now);
        } else {
          item.status = 'available';
          item.loanMember = null;
        }
      }
    }
  }

  function activeHoldFor(item, memberId) {
    if (item.reserved && item.reserved.memberId === memberId) {
      return item.reserved;
    }

    for (const hold of item.queued) {
      if (hold.memberId === memberId) return hold;
    }

    return null;
  }

  function activeCount(item) {
    return item.queued.length + (item.reserved ? 1 : 0);
  }

  return {
    lend(itemId, memberId) {
      expireDue();

      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === 'available') {
        item.status = 'lent';
        item.loanMember = memberId;
        item.reserved = null;
        return true;
      }

      if (item.status === 'set aside') {
        if (item.reserved && item.reserved.memberId === memberId) {
          item.reserved = null;
          item.status = 'lent';
          item.loanMember = memberId;
          return true;
        }

        return false;
      }

      return false;
    },

    giveBack(itemId) {
      expireDue();

      const item = items.get(itemId);
      if (!item) return;
      if (item.status !== 'lent') return;

      item.loanMember = null;
      const now = nowMs();

      if (item.queued.length > 0) {
        promote(item, now);
      } else {
        item.status = 'available';
        item.reserved = null;
      }
    },

    placeHold(memberId, itemId) {
      expireDue();

      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 404;

      if (activeHoldFor(item, memberId)) return 409;

      if (item.status === 'lent' && item.loanMember === memberId) {
        return 422;
      }

      if (item.status !== 'lent') return 422;
      if (activeCount(item) >= 10) return 422;

      const now = nowMs();

      item.queued.push({
        id: nextHoldId++,
        memberId,
        status: 'QUEUED',
        createdAt: now,
        reservedAt: null,
        expiresAt: null,
        position: item.queued.length + 1,
      });

      return 201;
    },

    tick() {
      expireDue();
    },

    status(itemId) {
      expireDue();

      const item = items.get(itemId);
      if (!item) return null;

      if (item.status === 'available') return 'available';
      if (item.status === 'lent') return 'lent';
      if (item.status === 'set aside') return 'set aside';
      return null;
    },

    heldFor(itemId) {
      expireDue();

      const item = items.get(itemId);
      if (!item) return null;

      if (item.status === 'set aside' && item.reserved) {
        return item.reserved.memberId;
      }

      return null;
    },

    waiting(itemId) {
      expireDue();

      const item = items.get(itemId);
      if (!item) return [];

      return item.queued.map((hold) => hold.memberId);
    },
  };
}
