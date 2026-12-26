export function create(clock) {
  const SET_ASIDE_MS = 72 * 60 * 60 * 1000;

  const members = new Map([
    ['ann', { active: true }],
    ['ben', { active: true }],
    ['cem', { active: true }],
    ['dia', { active: true }]
  ]);

  const items = new Map(
    ['saw', 'drill'].map((itemId) => [
      itemId,
      {
        state: 'available',
        loanedTo: null,
        heldFor: null,
        setAsideUntil: null,
        queue: []
      }
    ])
  );

  const holds = new Map();
  let nextHoldId = 1;

  function isTerminal(status) {
    return status === 'Collected' || status === 'Expired' || status === 'Cancelled';
  }

  function handOff(item, from) {
    item.state = 'available';
    item.loanedTo = null;
    item.heldFor = null;
    item.setAsideUntil = null;
    item.queue = item.queue.filter((hold) => !isTerminal(hold.status));

    const head = item.queue[0];
    if (!head) return;

    head.status = 'SetAside';
    head.setAsideUntil = from + SET_ASIDE_MS;
    item.state = 'set aside';
    item.heldFor = head.memberId;
    item.setAsideUntil = head.setAsideUntil;
  }

  function expireDue(now) {
    for (const item of items.values()) {
      while (item.state === 'set aside' && item.setAsideUntil <= now) {
        const windowEndedAt = item.setAsideUntil;
        const head = item.queue[0];

        if (head) {
          head.status = 'Expired';
          item.queue.shift();
        }

        handOff(item, windowEndedAt);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      expireDue(clock.now());

      const item = items.get(itemId);
      const member = members.get(memberId);
      if (!item || !member || !member.active) return false;
      if (item.state === 'lent') return false;

      if (item.state === 'set aside') {
        if (item.heldFor !== memberId) return false;

        const head = item.queue[0];
        if (!head || head.status !== 'SetAside' || head.memberId !== memberId) {
          return false;
        }

        head.status = 'Collected';
        item.queue.shift();
        item.state = 'lent';
        item.loanedTo = memberId;
        item.heldFor = null;
        item.setAsideUntil = null;
        return true;
      }

      if (item.state !== 'available') return false;

      item.state = 'lent';
      item.loanedTo = memberId;
      return true;
    },

    giveBack(itemId) {
      const now = clock.now();
      expireDue(now);

      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      handOff(item, now);
    },

    placeHold(memberId, itemId) {
      const now = clock.now();
      expireDue(now);

      const member = members.get(memberId);
      if (!member) return 401;
      if (!member.active) return 403;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state !== 'lent') return 409;

      for (const hold of holds.values()) {
        if (
          hold.itemId === itemId &&
          hold.memberId === memberId &&
          (hold.status === 'Queued' || hold.status === 'SetAside')
        ) {
          return 409;
        }
      }

      const hold = {
        holdId: `hold-${nextHoldId++}`,
        itemId,
        memberId,
        status: 'Queued',
        placedAt: now
      };

      holds.set(hold.holdId, hold);
      item.queue.push(hold);
      return 201;
    },

    tick() {
      expireDue(clock.now());
    },

    status(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      return item && item.state === 'set aside' ? item.heldFor : null;
    },

    waiting(itemId) {
      expireDue(clock.now());
      const item = items.get(itemId);
      if (!item) return [];

      return item.queue
        .filter(
          (hold) =>
            hold.status === 'Queued' && hold.memberId !== item.heldFor
        )
        .map((hold) => hold.memberId);
    }
  };
}
