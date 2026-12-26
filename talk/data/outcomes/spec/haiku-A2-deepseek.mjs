export function create(clock) {
  const WINDOW = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);

  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, { id, status: 'available', loanTo: null, holdId: null, holds: [] });
  }

  const holds = new Map();
  let holdCounter = 0;
  let holdSeq = 0;

  const nowMs = () => clock.now();

  function isEligible(memberId) {
    return members.has(memberId);
  }

  function promoteNext(item, baseTime) {
    for (const h of item.holds) {
      if (h.status !== 'WAITING') continue;
      if (!isEligible(h.member_id)) {
        h.status = 'EXPIRED';
        h.closed_at = baseTime;
        h.close_reason = 'INELIGIBLE';
        h.set_aside_until = null;
        continue;
      }
      h.status = 'SET_ASIDE';
      h.set_aside_until = baseTime + WINDOW;
      item.status = 'set aside';
      item.holdId = h.id;
      return h;
    }
    item.status = 'available';
    item.holdId = null;
    return null;
  }

  function applyExpiry(item, t) {
    while (item.status === 'set aside') {
      const h = holds.get(item.holdId);
      if (!h || h.status !== 'SET_ASIDE' || typeof h.set_aside_until !== 'number') {
        item.status = 'available';
        item.holdId = null;
        break;
      }
      if (t < h.set_aside_until) break;
      const expiryTime = h.set_aside_until;
      h.status = 'EXPIRED';
      h.closed_at = expiryTime;
      h.close_reason = 'EXPIRED';
      h.set_aside_until = null;
      item.holdId = null;
      promoteNext(item, expiryTime);
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item) return false;
    const t = nowMs();
    applyExpiry(item, t);

    if (item.status === 'lent') return false;

    if (item.status === 'set aside') {
      const h = holds.get(item.holdId);
      if (!h || h.status !== 'SET_ASIDE' || h.member_id !== memberId) return false;
      h.status = 'FULFILLED';
      h.closed_at = t;
      h.close_reason = 'FULFILLED';
      h.set_aside_until = null;
      item.holdId = null;
      item.status = 'lent';
      item.loanTo = memberId;
      return true;
    }

    item.status = 'lent';
    item.loanTo = memberId;
    return true;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) return;
    const t = nowMs();
    applyExpiry(item, t);
    if (item.status !== 'lent') return;
    item.loanTo = null;
    promoteNext(item, t);
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;
    const t = nowMs();
    applyExpiry(item, t);
    if (!members.has(memberId)) return 404;
    if (item.status !== 'lent') return 409;

    const already = item.holds.some(
      (h) => h.member_id === memberId && (h.status === 'WAITING' || h.status === 'SET_ASIDE')
    );
    if (already) return 409;

    const hold = {
      id: 'hold-' + ++holdCounter,
      item_id: itemId,
      member_id: memberId,
      status: 'WAITING',
      placed_at: t,
      set_aside_until: null,
      closed_at: null,
      close_reason: null,
      seq: ++holdSeq,
    };
    holds.set(hold.id, hold);
    item.holds.push(hold);
    return 201;
  }

  function tick() {
    const t = nowMs();
    for (const item of items.values()) {
      applyExpiry(item, t);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;
    const t = nowMs();
    applyExpiry(item, t);
    return item.status;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item) return null;
    const t = nowMs();
    applyExpiry(item, t);
    if (item.status !== 'set aside') return null;
    const h = holds.get(item.holdId);
    return h ? h.member_id : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];
    const t = nowMs();
    applyExpiry(item, t);
    return item.holds
      .filter((h) => h.status === 'WAITING')
      .sort((a, b) => a.placed_at - b.placed_at || a.seq - b.seq)
      .map((h) => h.member_id);
  }

  return { lend, giveBack, placeHold, tick, status, heldFor, waiting };
}
