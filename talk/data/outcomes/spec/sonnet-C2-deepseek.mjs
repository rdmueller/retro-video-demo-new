const DAY = 24 * 60 * 60 * 1000;
const MEMBERS = new Set(['ann', 'ben', 'cem', 'dia']);
const ITEM_IDS = ['saw', 'drill'];

export function create(clock) {
  const now = () => {
    try {
      return Number(clock.now());
    } catch {
      return 0;
    }
  };

  const items = new Map();
  for (const id of ITEM_IDS) {
    items.set(id, {
      id,
      state: 'available',
      borrower: null,
      readyHoldId: null,
      holds: []
    });
  }

  let nextHoldId = 1;

  const isKnownMember = memberId =>
    typeof memberId === 'string' && MEMBERS.has(memberId);

  const deadlineFor = time => {
    const date = new Date(time);
    const startOfDay = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    );
    return startOfDay + 4 * DAY;
  };

  const hasOpenHold = (item, memberId) =>
    item.holds.some(
      hold =>
        hold.memberId === memberId &&
        (hold.state === 'waiting' || hold.state === 'ready')
    );

  const firstWaitingHold = item =>
    item.holds.find(hold => hold.state === 'waiting') || null;

  const setAside = (item, hold, time) => {
    hold.state = 'ready';
    hold.deadline = deadlineFor(time);
    item.state = 'set aside';
    item.readyHoldId = hold.id;
  };

  const releaseToQueue = (item, time) => {
    const next = firstWaitingHold(item);
    if (next) {
      setAside(item, next, time);
    } else {
      item.state = 'available';
      item.readyHoldId = null;
      item.borrower = null;
    }
  };

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !isKnownMember(memberId)) return false;

      if (item.state === 'lent') return false;

      if (item.state === 'set aside') {
        const ready = item.holds.find(
          hold => hold.id === item.readyHoldId && hold.state === 'ready'
        );
        if (!ready || ready.memberId !== memberId) return false;

        ready.state = 'fulfilled';
        item.readyHoldId = null;
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      item.state = 'lent';
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;

      item.borrower = null;
      releaseToQueue(item, now());
    },

    placeHold(memberId, itemId) {
      if (!isKnownMember(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      if (item.state === 'available') return 409;

      if (item.state === 'lent' && item.borrower === memberId) return 409;

      if (hasOpenHold(item, memberId)) return 409;

      const createdAt = now();
      item.holds.push({
        id: nextHoldId++,
        memberId,
        createdAt,
        state: 'waiting',
        deadline: null
      });

      return 201;
    },

    tick() {
      const time = now();

      for (const item of items.values()) {
        if (item.state !== 'set aside') continue;

        const ready = item.holds.find(
          hold => hold.id === item.readyHoldId && hold.state === 'ready'
        );

        if (!ready || ready.deadline === null || time < ready.deadline) {
          continue;
        }

        ready.state = 'expired';
        item.readyHoldId = null;
        releaseToQueue(item, time);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside') return null;

      const ready = item.holds.find(
        hold => hold.id === item.readyHoldId && hold.state === 'ready'
      );
      return ready ? ready.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      return item.holds
        .filter(hold => hold.state === 'waiting')
        .map(hold => hold.memberId);
    }
  };
}
