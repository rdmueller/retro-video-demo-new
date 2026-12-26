const HOLD_DURATION_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const items = new Map();
  for (const id of ['saw', 'drill']) {
    items.set(id, {
      state: 'available',
      lentTo: null,
      queue: [],
      setAsideUntil: null,
    });
  }

  const members = new Map();
  for (const id of ['ann', 'ben', 'cem', 'dia']) {
    members.set(id, { active: true });
  }

  function now() {
    return clock.now();
  }

  function getItem(itemId) {
    return items.get(itemId);
  }

  function processDue() {
    const current = now();

    for (const item of items.values()) {
      if (item.state !== 'setaside') continue;

      while (
        item.state === 'setaside' &&
        item.setAsideUntil !== null &&
        item.setAsideUntil <= current
      ) {
        const expiredAt = item.setAsideUntil;
        const expiredHold = item.queue.shift();
        if (expiredHold) expiredHold.state = 'expired';

        if (item.queue.length === 0) {
          item.state = 'available';
          item.setAsideUntil = null;
          item.lentTo = null;
          break;
        }

        const nextHold = item.queue[0];
        nextHold.state = 'setaside';
        item.setAsideUntil = expiredAt + HOLD_DURATION_MS;
      }
    }
  }

  function lend(itemId, memberId) {
    processDue();

    const item = getItem(itemId);
    const member = members.get(memberId);
    if (!item || !member || !member.active) return false;

    if (item.state === 'available') {
      item.state = 'lent';
      item.lentTo = memberId;
      item.setAsideUntil = null;
      return true;
    }

    if (item.state === 'setaside') {
      const head = item.queue[0];
      if (!head || head.memberId !== memberId) return false;

      item.queue.shift();
      head.state = 'collected';
      item.state = 'lent';
      item.lentTo = memberId;
      item.setAsideUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    processDue();

    const item = getItem(itemId);
    if (!item || item.state !== 'lent') return;

    item.lentTo = null;

    if (item.queue.length === 0) {
      item.state = 'available';
      item.setAsideUntil = null;
      return;
    }

    item.state = 'setaside';
    item.queue[0].state = 'setaside';
    item.setAsideUntil = now() + HOLD_DURATION_MS;
  }

  function placeHold(memberId, itemId) {
    processDue();

    const member = members.get(memberId);
    if (memberId == null || !member) return 401;
    if (!member.active) return 403;

    const item = getItem(itemId);
    if (!item) return 404;

    if (item.state !== 'lent') return 409;

    const alreadyHolds = item.queue.some(
      (hold) =>
        hold.memberId === memberId &&
        (hold.state === 'queued' || hold.state === 'setaside')
    );
    if (alreadyHolds) return 409;

    item.queue.push({
      memberId,
      state: 'queued',
      placedAt: now(),
    });

    return 201;
  }

  function tick() {
    processDue();
  }

  function status(itemId) {
    processDue();

    const item = getItem(itemId);
    if (!item) return undefined;
    if (item.state === 'setaside') return 'set aside';
    return item.state;
  }

  function heldFor(itemId) {
    processDue();

    const item = getItem(itemId);
    if (!item || item.state !== 'setaside') return null;

    const head = item.queue[0];
    return head ? head.memberId : null;
  }

  function waiting(itemId) {
    processDue();

    const item = getItem(itemId);
    if (!item) return [];

    const holds = item.state === 'setaside' ? item.queue.slice(1) : item.queue.slice();

    return holds
      .filter((hold) => hold.state === 'queued' || hold.state === 'setaside')
      .map((hold) => hold.memberId);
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
