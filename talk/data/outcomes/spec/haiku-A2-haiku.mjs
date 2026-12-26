const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const ITEM_IDS = ['saw', 'drill'];
const MEMBERS = new Map([
  ['ann', 'ACTIVE'],
  ['ben', 'ACTIVE'],
  ['cem', 'ACTIVE'],
  ['dia', 'ACTIVE'],
]);

export function create(clock) {
  const items = new Map(
    ITEM_IDS.map((id) => [id, { status: 'available', lentTo: null }])
  );
  const holds = [];
  let nextId = 1;
  let nextSeq = 1;

  const isOpen = (h) => h.status === 'WAITING' || h.status === 'SET_ASIDE';
  const isEligible = (memberId) => MEMBERS.get(memberId) === 'ACTIVE';

  const activeOf = (itemId) =>
    holds.find((h) => h.itemId === itemId && h.status === 'SET_ASIDE') || null;

  // Holds are appended in placement order, so filtering keeps queue order.
  const queueOf = (itemId) =>
    holds.filter((h) => h.itemId === itemId && h.status === 'WAITING');

  const close = (h, status, reason, at) => {
    h.status = status;
    h.closedAt = at;
    h.closeReason = reason;
    h.setAsideUntil = null;
  };

  // Sets the first eligible waiting hold aside, or puts the item on the shelf.
  // Ineligible waiting holds passed over are marked EXPIRED with reason INELIGIBLE.
  const promote = (itemId, at) => {
    const item = items.get(itemId);
    item.lentTo = null;
    for (const h of queueOf(itemId)) {
      if (!isEligible(h.memberId)) {
        close(h, 'EXPIRED', 'INELIGIBLE', at);
        continue;
      }
      h.status = 'SET_ASIDE';
      h.setAsideUntil = at + WINDOW_MS;
      item.status = 'set aside';
      return;
    }
    item.status = 'available';
  };

  // Applies every expiry that has become due for one item, in chronological
  // order. The expiry moment is the end of the expired window, so the next
  // window starts exactly when the previous one ended.
  const expireDue = (itemId) => {
    let h;
    while ((h = activeOf(itemId)) && h.setAsideUntil <= clock.now()) {
      const until = h.setAsideUntil;
      close(h, 'EXPIRED', 'WINDOW_ENDED', until);
      promote(itemId, until);
    }
  };

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !MEMBERS.has(memberId)) return false;
      expireDue(itemId);

      if (item.status === 'available') {
        item.status = 'lent';
        item.lentTo = memberId;
        return true;
      }

      if (item.status === 'set aside') {
        const h = activeOf(itemId);
        if (!h || h.memberId !== memberId) return false;
        close(h, 'FULFILLED', 'PICKED_UP', clock.now());
        item.status = 'lent';
        item.lentTo = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;
      expireDue(itemId);
      if (item.status !== 'lent') return;
      promote(itemId, clock.now());
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!MEMBERS.has(memberId)) return 403;
      expireDue(itemId);

      const alreadyHeld = holds.some(
        (h) => h.itemId === itemId && h.memberId === memberId && isOpen(h)
      );
      if (alreadyHeld) return 409;
      if (item.status !== 'lent') return 409;

      holds.push({
        seq: nextSeq++,
        id: nextId++,
        itemId,
        memberId,
        status: 'WAITING',
        placedAt: clock.now(),
        setAsideUntil: null,
        closedAt: null,
        closeReason: null,
      });
      return 201;
    },

    tick() {
      for (const itemId of items.keys()) {
        expireDue(itemId);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;
      expireDue(itemId);
      return item.status;
    },

    heldFor(itemId) {
      if (!items.has(itemId)) return null;
      expireDue(itemId);
      const h = activeOf(itemId);
      return h ? h.memberId : null;
    },

    waiting(itemId) {
      if (!items.has(itemId)) return [];
      expireDue(itemId);
      return queueOf(itemId).map((h) => h.memberId);
    },
  };
}
