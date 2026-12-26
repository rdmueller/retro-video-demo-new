export function create(clock) {
  const WINDOW_MS = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', holds: [] }],
    ['drill', { state: 'available', holds: [] }]
  ]);
  let nextHoldId = 0;

  function compareHolds(a, b) {
    if (a.placedAt !== b.placedAt) return a.placedAt - b.placedAt;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  function waitingHolds(item) {
    return item.holds
      .filter(hold => hold.status === 'waiting')
      .sort(compareHolds);
  }

  function readyHold(item) {
    return item.holds.find(hold => hold.status === 'ready') || null;
  }

  function makeReady(item, hold, at) {
    hold.status = 'ready';
    hold.readyAt = at;
    hold.expiresAt = at + WINDOW_MS;
    item.state = 'set aside';
  }

  function applyExpiry(item, now) {
    while (item.state === 'set aside') {
      const current = readyHold(item);
      if (!current || now < current.expiresAt) break;

      const endedAt = current.expiresAt;
      current.status = 'expired';

      const next = waitingHolds(item)[0];
      if (next) {
        // Use the logical transition time so delayed jobs and lazy reads agree.
        makeReady(item, next, endedAt);
      } else {
        item.state = 'available';
      }
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      applyExpiry(item, clock.now());

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }

      if (item.state === 'set aside') {
        const hold = readyHold(item);
        if (!hold || hold.memberId !== memberId) return false;

        hold.status = 'fulfilled';
        item.state = 'lent';
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return false;

      const now = clock.now();
      applyExpiry(item, now);
      if (item.state !== 'lent') return false;

      const next = waitingHolds(item)[0];
      if (next) {
        makeReady(item, next, now);
      } else {
        item.state = 'available';
      }
      return true;
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return 404;

      const now = clock.now();
      applyExpiry(item, now);

      const duplicate = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
      );
      if (duplicate) return 409;
      if (item.state === 'available') return 409;

      const id = `hold-${String(++nextHoldId).padStart(8, '0')}`;
      item.holds.push({
        id,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: now,
        readyAt: null,
        expiresAt: null
      });
      return 201;
    },

    tick() {
      const now = clock.now();
      for (const item of items.values()) applyExpiry(item, now);
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      applyExpiry(item, clock.now());
      return item.state;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      applyExpiry(item, clock.now());
      if (item.state !== 'set aside') return null;

      const hold = readyHold(item);
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      applyExpiry(item, clock.now());
      return waitingHolds(item).map(hold => hold.memberId);
    }
  };
}
