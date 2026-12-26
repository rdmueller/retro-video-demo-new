export function create(clock) {
  const_window_ms: {
    // Labelled block is not used; keep the window as a constant below.
  }
  const WINDOW_MS = 72 * 60 * 60 * 1000;
  const members = new Set(['ann', 'ben', 'cem', 'dia']);
  const items = new Map([
    ['saw', { state: 'available', loanedTo: null, reservedHold: null, holds: [] }],
    ['drill', { state: 'available', loanedTo: null, reservedHold: null, holds: [] }]
  ]);
  let nextHoldId = 1;

  function setAsideNext(item, from) {
    const hold = item.holds.find(candidate => candidate.status === 'waiting');

    item.loanedTo = null;
    item.reservedHold = null;

    if (!hold) {
      item.state = 'available';
      return;
    }

    hold.status = 'set_aside';
    hold.setAsideUntil = from + WINDOW_MS;
    item.state = 'set aside';
    item.reservedHold = hold;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        item.loanedTo = memberId;
        item.reservedHold = null;
        return true;
      }

      if (item.state !== 'set aside') return false;

      const hold = item.reservedHold;
      if (!hold || hold.status !== 'set_aside' || hold.memberId !== memberId) {
        return false;
      }
      if (clock.now() >= hold.setAsideUntil) return false;

      hold.status = 'fulfilled';
      item.reservedHold = null;
      item.state = 'lent';
      item.loanedTo = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'lent') return;
      setAsideNext(item, clock.now());
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) return 401;

      const item = items.get(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (item.state === 'lent' && item.loanedTo === memberId) return 409;

      const hasOpenHold = item.holds.some(hold =>
        hold.memberId === memberId &&
        (hold.status === 'waiting' || hold.status === 'set_aside')
      );
      if (hasOpenHold) return 409;

      item.holds.push({
        holdId: nextHoldId++,
        itemId,
        memberId,
        status: 'waiting',
        placedAt: clock.now(),
        setAsideUntil: null
      });
      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        const hold = item.reservedHold;
        if (
          item.state === 'set aside' &&
          hold &&
          hold.status === 'set_aside' &&
          now >= hold.setAsideUntil
        ) {
          hold.status = 'expired';
          item.reservedHold = null;
          setAsideNext(item, now);
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.state !== 'set aside' || !item.reservedHold) return null;
      return item.reservedHold.status === 'set_aside'
        ? item.reservedHold.memberId
        : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      if (!item) return [];
      return item.holds
        .filter(hold => hold.status === 'waiting')
        .map(hold => hold.memberId);
    }
  };
}
