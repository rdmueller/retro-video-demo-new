const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
const ITEMS = ['saw', 'drill'];
const MEMBERS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  // state: 'available' | 'lent' | 'set aside'
  // queue: waiting holds, FIFO, each { memberId, placedAt }
  // setAside: { memberId, placedAt, until } while set aside, else null
  const items = new Map(
    ITEMS.map((id) => [id, { state: 'available', queue: [], setAside: null }])
  );

  const getItem = (itemId) => items.get(itemId) ?? null;

  const holdsActively = (item, memberId) =>
    item.queue.some((h) => h.memberId === memberId) ||
    (item.setAside !== null && item.setAside.memberId === memberId);

  // Set the item aside for the first queued hold, with a window starting at `from`.
  function setAsideForNext(item, from) {
    const hold = item.queue.shift();
    item.state = 'set aside';
    item.setAside = { memberId: hold.memberId, placedAt: hold.placedAt, until: from + WINDOW_MS };
  }

  // Process everything that has become due. Idempotent.
  function settle() {
    const now = clock.now();
    for (const item of items.values()) {
      while (item.state === 'set aside' && item.setAside.until <= now) {
        const expiredAt = item.setAside.until;
        item.setAside = null;
        if (item.queue.length > 0) {
          setAsideForNext(item, expiredAt);
        } else {
          item.state = 'available';
        }
      }
    }
  }

  return {
    lend(itemId, memberId) {
      settle();
      const item = getItem(itemId);
      if (!item || !MEMBERS.includes(memberId)) return false;

      if (item.state === 'available') {
        item.state = 'lent';
        return true;
      }
      if (item.state === 'set aside' && item.setAside.memberId === memberId) {
        item.setAside = null;
        item.state = 'lent';
        return true;
      }
      return false;
    },

    giveBack(itemId) {
      settle();
      const item = getItem(itemId);
      if (!item || item.state !== 'lent') return;

      if (item.queue.length > 0) {
        setAsideForNext(item, clock.now());
      } else {
        item.state = 'available';
      }
    },

    placeHold(memberId, itemId) {
      settle();
      if (!MEMBERS.includes(memberId)) return 401;
      const item = getItem(itemId);
      if (!item) return 404;
      if (item.state === 'available') return 409;
      if (holdsActively(item, memberId)) return 409;

      item.queue.push({ memberId, placedAt: clock.now() });
      return 201;
    },

    tick() {
      settle();
    },

    status(itemId) {
      settle();
      const item = getItem(itemId);
      return item ? item.state : null;
    },

    heldFor(itemId) {
      settle();
      const item = getItem(itemId);
      return item && item.setAside ? item.setAside.memberId : null;
    },

    waiting(itemId) {
      settle();
      const item = getItem(itemId);
      return item ? item.queue.map((h) => h.memberId) : [];
    },
  };
}
