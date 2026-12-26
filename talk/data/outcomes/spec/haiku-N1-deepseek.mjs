const SHELF_DURATION_MS = 72 * 60 * 60 * 1000;

const ITEM_IDS = ['saw', 'drill'];
const MEMBER_IDS = ['ann', 'ben', 'cem', 'dia'];

export function create(clock) {
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      state: 'available',
      queue: [],
      shelf: null,
      lentTo: null,
    });
  }

  const now = () => clock.now();
  const memberExists = (memberId) => MEMBER_IDS.includes(memberId);

  function processDue(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'set aside' || !item.shelf) return;

    const currentTime = now();
    if (currentTime <= item.shelf.deadline) return;

    item.shelf = null;

    if (item.queue.length > 0) {
      const nextMember = item.queue.shift();
      item.state = 'set aside';
      item.shelf = {
        memberId: nextMember,
        deadline: currentTime + SHELF_DURATION_MS,
      };
    } else {
      item.state = 'available';
      item.lentTo = null;
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !memberExists(memberId)) return false;

    const currentTime = now();

    if (item.state === 'set aside' && item.shelf && currentTime > item.shelf.deadline) {
      const expiredHolder = item.shelf.memberId;
      processDue(itemId);

      if (memberId === expiredHolder) {
        return false;
      }
    }

    if (item.state === 'available') {
      item.state = 'lent';
      item.lentTo = memberId;
      item.shelf = null;
      return true;
    }

    if (item.state === 'set aside') {
      if (
        item.shelf &&
        item.shelf.memberId === memberId &&
        currentTime <= item.shelf.deadline
      ) {
        item.shelf = null;
        item.state = 'lent';
        item.lentTo = memberId;
        return true;
      }
      return false;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item || item.state !== 'lent') return;

    item.lentTo = null;

    if (item.queue.length > 0) {
      const nextMember = item.queue.shift();
      item.state = 'set aside';
      item.shelf = {
        memberId: nextMember,
        deadline: now() + SHELF_DURATION_MS,
      };
    } else {
      item.state = 'available';
      item.shelf = null;
    }
  }

  function placeHold(memberId, itemId) {
    const item = items.get(itemId);
    if (!item) return 404;
    if (!memberExists(memberId)) return 404;

    processDue(itemId);

    if (item.state === 'available') {
      return 409;
    }

    if (item.state === 'set aside') {
      return 409;
    }

    if (
      item.queue.includes(memberId) ||
      (item.shelf && item.shelf.memberId === memberId)
    ) {
      return 409;
    }

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    for (const itemId of items.keys()) {
      processDue(itemId);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    processDue(itemId);
    return item.state;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item) return null;

    processDue(itemId);

    if (item.state === 'set aside' && item.shelf) {
      return item.shelf.memberId;
    }

    return null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) return [];

    processDue(itemId);
    return item.queue.slice();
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
