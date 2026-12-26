export function create(clock) {
  const members = new Set(["ann", "ben", "cem", "dia"]);
  const items = new Map();

  for (const itemId of ["saw", "drill"]) {
    items.set(itemId, {
      itemId,
      state: "available",
      borrower: null,
      holder: null,
      holds: []
    });
  }

  let nextHoldId = 1;

  function isActive(hold) {
    return hold.status === "waiting" || hold.status === "ready";
  }

  function readyHold(item) {
    return item.holds.find((hold) => hold.status === "ready") || null;
  }

  function waitingHolds(item) {
    return item.holds
      .filter((hold) => hold.status === "waiting")
      .sort((a, b) =>
        a.createdAt - b.createdAt || a.sequence - b.sequence
      );
  }

  function makePickupDeadline(now) {
    const day = new Date(now);
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCDate(day.getUTCDate() + 4);
    return day.getTime() - 1000;
  }

  function passToNext(item, now) {
    const next = waitingHolds(item)[0];

    item.borrower = null;
    item.holder = null;

    if (!next) {
      item.state = "available";
      return;
    }

    next.status = "ready";
    next.readyAt = now;
    next.pickupDeadline = makePickupDeadline(now);

    item.state = "set_aside";
    item.holder = next.memberId;
  }

  function expireDue(item, now) {
    const hold = readyHold(item);

    if (!hold || now <= hold.pickupDeadline) {
      return;
    }

    hold.status = "expired";
    hold.closedAt = now;
    hold.closeReason = "deadline_passed";

    passToNext(item, now);
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);

      if (!item || !members.has(memberId)) {
        return false;
      }

      const now = clock.now();
      expireDue(item, now);

      if (item.state === "set_aside") {
        const hold = readyHold(item);

        if (!hold || hold.memberId !== memberId) {
          return false;
        }

        hold.status = "fulfilled";
        hold.closedAt = now;
        hold.closeReason = "lent";

        item.state = "lent";
        item.borrower = memberId;
        item.holder = null;
        return true;
      }

      if (item.state !== "available") {
        return false;
      }

      item.state = "lent";
      item.borrower = memberId;
      item.holder = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);

      if (!item) {
        return;
      }

      const now = clock.now();
      expireDue(item, now);

      if (item.state !== "lent") {
        return;
      }

      passToNext(item, now);
    },

    placeHold(memberId, itemId) {
      if (!members.has(memberId)) {
        return 401;
      }

      const item = items.get(itemId);

      if (!item) {
        return 404;
      }

      const now = clock.now();
      expireDue(item, now);

      if (item.state !== "lent" && item.state !== "set_aside") {
        return 409;
      }

      if (item.state === "lent" && item.borrower === memberId) {
        return 409;
      }

      if (item.holds.some(
        (hold) => hold.memberId === memberId && isActive(hold)
      )) {
        return 409;
      }

      let activeHoldCount = 0;

      for (const otherItem of items.values()) {
        for (const hold of otherItem.holds) {
          if (hold.memberId === memberId && isActive(hold)) {
            activeHoldCount += 1;
          }
        }
      }

      if (activeHoldCount >= 5) {
        return 409;
      }

      const sequence = nextHoldId++;
      item.holds.push({
        id: `h_${sequence}`,
        sequence,
        itemId,
        memberId,
        status: "waiting",
        createdAt: now
      });

      return 201;
    },

    tick() {
      const now = clock.now();

      for (const item of items.values()) {
        expireDue(item, now);
      }
    },

    status(itemId) {
      const item = items.get(itemId);

      if (!item) {
        return null;
      }

      expireDue(item, clock.now());

      if (item.state === "set_aside") {
        return "set aside";
      }

      return item.state;
    },

    heldFor(itemId) {
      const item = items.get(itemId);

      if (!item) {
        return null;
      }

      expireDue(item, clock.now());
      return item.state === "set_aside" ? item.holder : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);

      if (!item) {
        return [];
      }

      expireDue(item, clock.now());
      return waitingHolds(item).map((hold) => hold.memberId);
    }
  };
}
