const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MEMBER_IDS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEM_IDS = ['saw', 'drill'];

export function create(clock) {
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      id: itemId,
      status: 'available',
      reserved_for_hold_id: null,
      reserved_until: null,
      loan_member_id: null,
      holds: []
    });
  }

  let nextHoldId = 1;
  let nextSequence = 1;

  function nowMs() {
    return Number(clock.now());
  }

  function waitingHolds(item) {
    return item.holds
      .filter((hold) => hold.status === 'waiting')
      .sort((a, b) => {
        if (a.placed_at !== b.placed_at) return a.placed_at - b.placed_at;
        return a.sequence - b.sequence;
      });
  }

  function activeHold(item) {
    if (item.reserved_for_hold_id == null) return null;
    return item.holds.find((hold) => hold.id === item.reserved_for_hold_id) || null;
  }

  function clearReservation(item) {
    item.reserved_for_hold_id = null;
    item.reserved_until = null;
  }

  function activateHold(item, hold, now) {
    hold.status = 'active';
    hold.activated_at = now;
    hold.expires_at = now + THREE_DAYS_MS;

    item.status = 'reserved';
    item.reserved_for_hold_id = hold.id;
    item.reserved_until = hold.expires_at;
    item.loan_member_id = null;
  }

  function expireItem(item, now) {
    if (item.status !== 'reserved') return;

    const current = activeHold(item);
    const expiresAt = current ? current.expires_at : item.reserved_until;

    if (expiresAt == null || now < expiresAt) return;

    if (current && current.status === 'active') {
      current.status = 'expired';
    }

    clearReservation(item);

    const next = waitingHolds(item)[0];
    if (next) {
      activateHold(item, next, now);
    } else {
      item.status = 'available';
      item.loan_member_id = null;
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBER_IDS.has(memberId)) return false;

      const now = nowMs();
      expireItem(item, now);

      if (item.status === 'available') {
        item.status = 'on_loan';
        item.loan_member_id = memberId;
        clearReservation(item);
        return true;
      }

      if (item.status === 'on_loan') return false;

      if (item.status === 'reserved') {
        const current = activeHold(item);
        if (
          current &&
          current.status === 'active' &&
          current.member_id === memberId &&
          now < current.expires_at
        ) {
          current.status = 'fulfilled';
          item.status = 'on_loan';
          item.loan_member_id = memberId;
          clearReservation(item);
          return true;
        }
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;

      const now = nowMs();
      expireItem(item, now);

      if (item.status !== 'on_loan') return;

      item.loan_member_id = null;

      const next = waitingHolds(item)[0];
      if (next) {
        activateHold(item, next, now);
      } else {
        item.status = 'available';
        clearReservation(item);
      }
    },

    placeHold(memberId, itemId) {
      if (memberId == null) return 401;
      if (!MEMBER_IDS.has(memberId)) return 403;

      const item = items.get(itemId);
      if (!item) return 404;

      const now = nowMs();
      expireItem(item, now);

      if (item.status === 'available') return 409;

      const alreadyHolding = item.holds.some(
        (hold) =>
          hold.member_id === memberId &&
          (hold.status === 'waiting' || hold.status === 'active')
      );

      if (alreadyHolding) return 409;

      item.holds.push({
        id: nextHoldId++,
        item_id: itemId,
        member_id: memberId,
        status: 'waiting',
        placed_at: now,
        activated_at: null,
        expires_at: null,
        sequence: nextSequence++
      });

      return 201;
    },

    tick() {
      const now = nowMs();
      for (const item of items.values()) {
        expireItem(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      expireItem(item, nowMs());

      if (item.status === 'on_loan') return 'lent';
      if (item.status === 'reserved') return 'set aside';
      return 'available';
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      expireItem(item, nowMs());

      if (item.status !== 'reserved') return null;

      const current = activeHold(item);
      if (!current || current.status !== 'active') return null;

      return current.member_id;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      expireItem(item, nowMs());

      return waitingHolds(item).map((hold) => hold.member_id);
    }
  };
}
