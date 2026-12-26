const HOLD_WINDOW_MS = 72 * 60 * 60 * 1000;

export function create(clock) {
  const now = () => (clock && typeof clock.now === "function" ? clock.now() : Date.now());

  const members = new Set(["ann", "ben", "cem", "dia"]);

  function makeItem(id) {
    return {
      id,
      status: "available",
      holder: null,
      setAsideFor: null,
      setAsideUntil: null,
      queue: []
    };
  }

  const items = new Map([
    ["saw", makeItem("saw")],
    ["drill", makeItem("drill")]
  ]);

  let nextHoldId = 1;

  function makeHold(itemId, memberId, placedAt) {
    return {
      holdId: `H-${nextHoldId++}`,
      itemId,
      memberId,
      status: "Queued",
      placedAt,
      setAsideUntil: null
    };
  }

  function makeAvailable(item) {
    item.status = "available";
    item.holder = null;
    item.setAsideFor = null;
    item.setAsideUntil = null;
  }

  function setAside(item, hold, until) {
    hold.status = "SetAside";
    hold.setAsideUntil = until;

    item.status = "set aside";
    item.holder = null;
    item.setAsideFor = hold.memberId;
    item.setAsideUntil = until;
  }

  function expireDue(item, currentTime) {
    while (
      item.status === "set aside" &&
      item.setAsideUntil !== null &&
      item.setAsideUntil <= currentTime
    ) {
      const deadline = item.setAsideUntil;

      let head = item.queue[0];
      if (head && head.status === "SetAside") {
        head.status = "Expired";
        head.setAsideUntil = deadline;
        item.queue.shift();
      } else {
        const index = item.queue.findIndex((hold) => hold.status === "SetAside");
        if (index !== -1) {
          const [hold] = item.queue.splice(index, 1);
          hold.status = "Expired";
        }
      }

      if (item.queue.length > 0) {
        head = item.queue[0];
        setAside(item, head, deadline + HOLD_WINDOW_MS);
      } else {
        makeAvailable(item);
      }
    }
  }

  function refresh(item) {
    if (item) {
      expireDue(item, now());
    }
  }

  function lend(itemId, memberId) {
    const item = items.get(itemId);
    if (!item || !members.has(memberId)) {
      return false;
    }

    expireDue(item, now());

    if (item.status === "available") {
      item.status = "lent";
      item.holder = memberId;
      item.setAsideFor = null;
      item.setAsideUntil = null;
      return true;
    }

    if (item.status === "set aside") {
      if (item.setAsideFor !== memberId) {
        return false;
      }

      const head = item.queue[0];
      if (!head || head.memberId !== memberId || head.status !== "SetAside") {
        return false;
      }

      head.status = "Collected";
      item.queue.shift();

      item.status = "lent";
      item.holder = memberId;
      item.setAsideFor = null;
      item.setAsideUntil = null;
      return true;
    }

    return false;
  }

  function giveBack(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return;
    }

    const currentTime = now();
    expireDue(item, currentTime);

    if (item.status !== "lent") {
      return;
    }

    item.holder = null;

    if (item.queue.length > 0) {
      const head = item.queue[0];
      setAside(item, head, currentTime + HOLD_WINDOW_MS);
    } else {
      makeAvailable(item);
    }
  }

  function placeHold(memberId, itemId) {
    if (!members.has(memberId)) {
      return 401;
    }

    const item = items.get(itemId);
    if (!item) {
      return 404;
    }

    const currentTime = now();
    expireDue(item, currentTime);

    if (item.status !== "lent") {
      return 409;
    }

    const alreadyHeld = item.queue.some(
      (hold) =>
        hold.memberId === memberId &&
        (hold.status === "Queued" || hold.status === "SetAside")
    );

    if (alreadyHeld) {
      return 409;
    }

    item.queue.push(makeHold(itemId, memberId, currentTime));
    return 201;
  }

  function tick() {
    const currentTime = now();
    for (const item of items.values()) {
      expireDue(item, currentTime);
    }
  }

  function status(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return undefined;
    }

    refresh(item);
    return item.status;
  }

  function heldFor(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return null;
    }

    refresh(item);
    return item.status === "set aside" ? item.setAsideFor : null;
  }

  function waiting(itemId) {
    const item = items.get(itemId);
    if (!item) {
      return [];
    }

    refresh(item);
    return item.queue
      .filter((hold) => hold.status === "Queued")
      .map((hold) => hold.memberId);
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
