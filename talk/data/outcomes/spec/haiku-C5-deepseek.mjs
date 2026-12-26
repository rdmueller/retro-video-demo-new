const SET_ASIDE_MS = 72 * 60 * 60 * 1000;
const MEMBERS = new Set(["ann", "ben", "cem", "dia"]);
const ITEM_IDS = ["saw", "drill"];

export function create(clock) {
  const items = new Map();

  for (const itemId of ITEM_IDS) {
    items.set(itemId, {
      state: "available",
      borrower: null,
      setAside: null,
      setAsideUntil: null,
      queue: [],
    });
  }

  function now() {
    return Number(clock.now());
  }

  function processDue(nowMs) {
    for (const item of items.values()) {
      while (
        item.state === "set aside" &&
        item.setAsideUntil !== null &&
        nowMs >= item.setAsideUntil
      ) {
        const dueAt = item.setAsideUntil;
        item.setAside = null;
        item.setAsideUntil = null;

        if (item.queue.length > 0) {
          item.setAside = item.queue.shift();
          item.setAsideUntil = dueAt + SET_ASIDE_MS;
          item.state = "set aside";
        } else {
          item.state = "available";
        }
      }
    }
  }

  function lend(itemId, memberId) {
    const nowMs = now();
    processDue(nowMs);

    const item = items.get(itemId);
    if (!item || !MEMBERS.has(memberId)) {
      return false;
    }

    if (item.state === "available") {
      item.state = "lent";
      item.borrower = memberId;
      item.setAside = null;
      item.setAsideUntil = null;
      return true;
    }

    if (item.state === "set aside" && item.setAside === memberId) {
      item.state = "lent";
      item.borrower = memberId;
      item.setAside = null;
      item.setAsideUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const nowMs = now();
    processDue(nowMs);

    const item = items.get(itemId);
    if (!item || item.state !== "lent") {
      return;
    }

    item.borrower = null;

    if (item.queue.length > 0) {
      item.state = "set aside";
      item.setAside = item.queue.shift();
      item.setAsideUntil = nowMs + SET_ASIDE_MS;
    } else {
      item.state = "available";
      item.setAside = null;
      item.setAsideUntil = null;
    }
  }

  function placeHold(memberId, itemId) {
    const nowMs = now();
    processDue(nowMs);

    if (!MEMBERS.has(memberId)) {
      return 401;
    }

    const item = items.get(itemId);
    if (!item) {
      return 404;
    }

    if (item.state !== "lent") {
      return 409;
    }

    if (item.queue.includes(memberId)) {
      return 409;
    }

    item.queue.push(memberId);
    return 201;
  }

  function tick() {
    processDue(now());
  }

  function status(itemId) {
    const nowMs = now();
    processDue(nowMs);

    const item = items.get(itemId);
    return item ? item.state : null;
  }

  function heldFor(itemId) {
    const nowMs = now();
    processDue(nowMs);

    const item = items.get(itemId);
    if (!item || item.state !== "set aside") {
      return null;
    }
    return item.setAside;
  }

  function waiting(itemId) {
    const nowMs = now();
    processDue(nowMs);

    const item = items.get(itemId);
    return item ? item.queue.slice() : [];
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
