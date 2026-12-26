export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map();

  function makeItem(id) {
    return {
      id,
      state: 'available',
      borrower: null,
      holds: []
    };
  }

  items.set('saw', makeItem('saw'));
  items.set('drill', makeItem('drill'));

  let nextHoldId = 1;
  const pendingEmails = [];

  function getItem(itemId) {
    return items.get(itemId) || null;
  }

  function isActive(hold) {
    return hold.state === 'waiting' || hold.state === 'setaside';
  }

  function findSetAsideHold(item) {
    return item.holds.find(hold => hold.state === 'setaside') || null;
  }

  function findFirstWaitingHold(item) {
    return item.holds.find(hold => hold.state === 'waiting') || null;
  }

  function collectByTime(now) {
    const date = new Date(now);
    return Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + 3,
      23,
      59,
      59,
      999
    );
  }

  function attemptEmail(record) {
    // No mail transport is part of this module's interface.
    // Delivery is treated as successful here; failures can be retained for retry.
    return true;
  }

  function queueEmail(memberId, collectBy) {
    const record = { memberId, collectBy };
    if (!attemptEmail(record)) {
      pendingEmails.push(record);
    }
  }

  function retryEmails() {
    for (let i = 0; i < pendingEmails.length;) {
      if (attemptEmail(pendingEmails[i])) {
        pendingEmails.splice(i, 1);
      } else {
        i++;
      }
    }
  }

  function markAvailable(item) {
    item.state = 'available';
    item.borrower = null;
  }

  function setAside(item, hold, now) {
    hold.state = 'setaside';
    hold.collectBy = collectByTime(now);
    item.state = 'set aside';
    item.borrower = null;
    queueEmail(hold.memberId, hold.collectBy);
  }

  function expireHold(item, hold, now) {
    hold.state = 'expired';

    const next = findFirstWaitingHold(item);
    if (next) {
      setAside(item, next, now);
    } else {
      markAvailable(item);
    }
  }

  function lend(itemId, memberId) {
    if (!members.has(memberId)) return false;

    const item = getItem(itemId);
    if (!item) return false;

    const now = clock.now();

    if (item.state === 'set aside') {
      const hold = findSetAsideHold(item);

      if (!hold) {
        markAvailable(item);
      } else if (now > hold.collectBy) {
        expireHold(item, hold, now);
      }
    }

    if (item.state === 'lent') {
      return false;
    }

    if (item.state === 'available') {
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    if (item.state === 'set aside') {
      const hold = findSetAsideHold(item);
      if (!hold || hold.memberId !== memberId) {
        return false;
      }

      hold.state = 'fulfilled';
      item.state = 'lent';
      item.borrower = memberId;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = getItem(itemId);
    if (!item) return;

    if (item.state !== 'lent') return;

    const now = clock.now();
    const next = findFirstWaitingHold(item);

    if (next) {
      setAside(item, next, now);
    } else {
      markAvailable(item);
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) return 401;

    const item = getItem(itemId);
    if (!item) return 404;

    if (item.state === 'available') return 409;

    if (item.borrower === memberId) return 409;

    if (item.holds.some(hold => isActive(hold) && hold.memberId === memberId)) {
      return 409;
    }

    item.holds.push({
      id: nextHoldId++,
      memberId,
      createdAt: clock.now(),
      state: 'waiting',
      collectBy: null
    });

    return 201;
  }

  function tick() {
    const now = clock.now();
    let expiredCount = 0;

    for (const item of items.values()) {
      if (item.state !== 'set aside') continue;

      const hold = findSetAsideHold(item);
      if (hold && now > hold.collectBy) {
        expireHold(item, hold, now);
        expiredCount++;
      }
    }

    retryEmails();
    return expiredCount;
  }

  function status(itemId) {
    const item = getItem(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const item = getItem(itemId);
    if (!item || item.state !== 'set aside') return null;

    const hold = findSetAsideHold(item);
    return hold ? hold.memberId : null;
  }

  function waiting(itemId) {
    const item = getItem(itemId);
    if (!item) return [];

    return item.holds
      .filter(hold => hold.state === 'waiting')
      .map(hold => hold.memberId);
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
