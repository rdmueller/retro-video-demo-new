export function create(clock) {
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', makeItem()],
    ['drill', makeItem()],
  ]);

  const HOUR_MS = 3600000;
  const PICKUP_MS = 72 * HOUR_MS;
  let nextHoldNumber = 1;

  function makeItem() {
    return { state: 'available', borrower: null, holds: [] };
  }

  function now() {
    return clock.now();
  }

  function hasOpenHold(item, memberId) {
    return item.holds.some(
      (hold) =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'ready')
    );
  }

  function firstWaitingIndex(item) {
    return item.holds.findIndex((hold) => hold.status === 'waiting');
  }

  function readyIndex(item) {
    return item.holds.findIndex((hold) => hold.status === 'ready');
  }

  return {
    lend(itemId, memberId) {
      if (!members.has(memberId)) return false;

      const item = items.get(itemId);
      if (!item) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      if (item.state === 'lent') {
        return false;
      }

      if (item.state === 'set aside') {
        const index = readyIndex(item);
        if (index === -1) return false;

        const hold = item.holds[index];
        if (hold.memberId !== memberId) return false;

        item.holds.splice(index, 1);
        item.state = 'lent';
        item.borrower = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item) return;
      if (item.state !== 'lent') return;

      item.state = 'available';
      item.borrower = null;

      const nextIndex = firstWaitingIndex(item);
      if (nextIndex !== -1) {
        const next = item.holds[nextIndex];
        next.status = 'ready';
        next.deadline = now() + PICKUP_MS;
        item.state = 'set aside';
      }
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;

      if (item.state === 'available') {
        return 409;
      }

      if (item.state === 'lent' && item.borrower === memberId) {
        return 409;
      }

      if (hasOpenHold(item, memberId)) {
        return 409;
      }

      item.holds.push({
        holdId: `h-${nextHoldNumber++}`,
        itemId,
        memberId,
        status: 'waiting',
        deadline: null,
      });

      return 201;
    },

    tick() {
      const currentTime = now();

      for (const item of items.values()) {
        if (item.state !== 'set aside') continue;

        const index = readyIndex(item);
        if (index === -1) {
          const nextIndex = firstWaitingIndex(item);
          if (nextIndex !== -1) {
            const next = item.holds[nextIndex];
            next.status = 'ready';
            next.deadline = currentTime + PICKUP_MS;
          } else {
            item.state = 'available';
            item.borrower = null;
          }
          continue;
        }

        const ready = item.holds[index];
        if (ready.deadline !== null && currentTime >= ready.deadline) {
          item.holds.splice(index, 1);

          const nextIndex = firstWaitingIndex(item);
          if (nextIndex !== -1) {
            const next = item.holds[nextIndex];
            next.status = 'ready';
            next.deadline = currentTime + PICKUP_MS;
          } else {
            item.state = 'available';
            item.borrower = null;
          }
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside') return null;

      const hold = item.holds.find((h) => h.status === 'ready');
      return hold ? hold.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];

      return item.holds
        .filter((hold) => hold.status === 'waiting')
        .map((hold) => hold.memberId);
    },
  };
}
