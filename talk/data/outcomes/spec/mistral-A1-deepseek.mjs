const THREE_DAYS_MS = 259200000;
const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = new Set(['ann', 'ben', 'cem', 'dia']);

export function create(clock) {
  function currentTime() {
    try {
      const value = clock && typeof clock.now === 'function' ? clock.now() : 0;
      return typeof value === 'number' ? value : Number(value);
    } catch {
      return 0;
    }
  }

  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, {
      id,
      status: 'available',
      currentBorrowerId: null,
      setAsideForMemberId: null,
      setAsideExpiresAt: null
    });
  }

  const holds = [];
  let holdSequence = 0;

  function nextHoldId() {
    holdSequence += 1;
    return `00000000-0000-4000-8000-${String(holdSequence).padStart(12, '0')}`;
  }

  function compareHolds(a, b) {
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  }

  function queuedHoldsForItem(itemId) {
    return holds
      .filter((hold) => hold.itemId === itemId && hold.status === 'queued')
      .sort(compareHolds);
  }

  function currentSetAsideHold(itemId) {
    return holds.find(
      (hold) => hold.itemId === itemId && hold.status === 'set-aside'
    ) || null;
  }

  function processDue() {
    const now = currentTime();

    for (const item of items.values()) {
      while (
        item.status === 'set aside' &&
        item.setAsideExpiresAt !== null &&
        item.setAsideExpiresAt <= now
      ) {
        const dueTime = item.setAsideExpiresAt;
        const current = currentSetAsideHold(item.id);

        if (current) {
          current.status = 'expired';
        }

        const queue = queuedHoldsForItem(item.id);

        if (queue.length > 0) {
          const next = queue[0];
          next.status = 'set-aside';
          next.expiresAt = dueTime + THREE_DAYS_MS;

          item.status = 'set aside';
          item.currentBorrowerId = null;
          item.setAsideForMemberId = next.memberId;
          item.setAsideExpiresAt = next.expiresAt;
        } else {
          item.status = 'available';
          item.currentBorrowerId = null;
          item.setAsideForMemberId = null;
          item.setAsideExpiresAt = null;
        }
      }
    }
  }

  function lend(itemId, memberId) {
    processDue();

    const item = items.get(itemId);
    if (!item || !MEMBER_IDS.has(memberId)) return false;

    if (item.status === 'available') {
      item.status = 'lent';
      item.currentBorrowerId = memberId;
      item.setAsideForMemberId = null;
      item.setAsideExpiresAt = null;
      return true;
    }

    if (
      item.status === 'set aside' &&
      item.setAsideForMemberId === memberId
    ) {
      const hold = currentSetAsideHold(itemId);
      if (hold) {
        hold.status = 'fulfilled';
      }

      item.status = 'lent';
      item.currentBorrowerId = memberId;
      item.setAsideForMemberId = null;
      item.setAsideExpiresAt = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    processDue();

    const item = items.get(itemId);
    if (!item || item.status !== 'lent') return;

    const now = currentTime();
    item.currentBorrowerId = null;

    const queue = queuedHoldsForItem(itemId);

    if (queue.length === 0) {
      item.status = 'available';
      item.setAsideForMemberId = null;
      item.setAsideExpiresAt = null;
      return;
    }

    const head = queue[0];
    head.status = 'set-aside';
    head.expiresAt = now + THREE_DAYS_MS;

    item.status = 'set aside';
    item.setAsideForMemberId = head.memberId;
    item.setAsideExpiresAt = head.expiresAt;
  }

  function placeHold(memberId, itemId) {
    processDue();

    const item = items.get(itemId);
    if (!item || !MEMBER_IDS.has(memberId)) return 404;
    if (item.status !== 'lent') return 400;

    if (item.currentBorrowerId === memberId) return 409;

    const alreadyHolds = holds.some(
      (hold) =>
        hold.itemId === itemId &&
        hold.memberId === memberId &&
        (hold.status === 'queued' || hold.status === 'set-aside')
    );

    if (alreadyHolds) return 409;

    holds.push({
      id: nextHoldId(),
      itemId,
      memberId,
      createdAt: currentTime(),
      status: 'queued',
      position: null,
      expiresAt: null
    });

    return 201;
  }

  function tick() {
    processDue();
  }

  function status(itemId) {
    processDue();

    const item = items.get(itemId);
    return item ? item.status : null;
  }

  function heldFor(itemId) {
    processDue();

    const item = items.get(itemId);
    if (!item || item.status !== 'set aside') return null;
    return item.setAsideForMemberId;
  }

  function waiting(itemId) {
    processDue();

    const item = items.get(itemId);
    if (!item) return [];

    return queuedHoldsForItem(itemId).map((hold) => hold.memberId);
  }

  return {
    lend,
    giveBack,
    placeHold,
    tick,
    status,
    heldFor,
    waiting
  };
}
