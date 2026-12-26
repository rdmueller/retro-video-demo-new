export function create(clock) {
  const RESERVATION_MS = 72 * 60 * 60 * 1000;
  const members = new Set(["ann", "ben", "cem", "dia"]);
  const items = new Map([
    ["saw", { status: "available", borrower: null, holds: [] }],
    ["drill", { status: "available", borrower: null, holds: [] }]
  ]);
  let sequence = 0;

  function queuedHolds(item) {
    return item.holds
      .filter((hold) => hold.status === "QUEUED")
      .sort((a, b) =>
        a.createdAt - b.createdAt || a.sequence - b.sequence
      );
  }

  function reserve(item, hold, startTime) {
    hold.status = "RESERVED";
    hold.reservedUntil = startTime + RESERVATION_MS;
    item.status = "set aside";
  }

  function tick() {
    const now = clock.now();

    for (const item of items.values()) {
      while (item.status === "set aside") {
        const current = item.holds.find(
          (hold) => hold.status === "RESERVED"
        );

        if (!current || current.reservedUntil > now) {
          break;
        }

        const expiredAt = current.reservedUntil;
        item.holds.splice(item.holds.indexOf(current), 1);

        const next = queuedHolds(item)[0];
        if (!next) {
          item.status = "available";
          item.borrower = null;
          break;
        }

        reserve(item, next, expiredAt);
      }
    }
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) {
        return false;
      }

      if (item.status === "available") {
        item.status = "lent";
        item.borrower = memberId;
        return true;
      }

      if (item.status !== "set aside") {
        return false;
      }

      const reservation = item.holds.find(
        (hold) => hold.status === "RESERVED"
      );

      if (!reservation || reservation.memberId !== memberId) {
        return false;
      }

      item.holds.splice(item.holds.indexOf(reservation), 1);
      item.status = "lent";
      item.borrower = memberId;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== "lent") {
        return;
      }

      item.borrower = null;
      const next = queuedHolds(item)[0];

      if (next) {
        reserve(item, next, clock.now());
      } else {
        item.status = "available";
      }
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) {
        return 404;
      }
      if (!members.has(memberId)) {
        return 404;
      }
      if (item.status !== "lent") {
        return 409;
      }
      if (item.holds.some((hold) => hold.memberId === memberId)) {
        return 409;
      }
      if (item.holds.length >= 10) {
        return 422;
      }

      item.holds.push({
        memberId,
        status: "QUEUED",
        createdAt: clock.now(),
        reservedUntil: null,
        sequence: sequence++
      });
      return 201;
    },

    tick,

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== "set aside") {
        return null;
      }

      const reservation = item.holds.find(
        (hold) => hold.status === "RESERVED"
      );
      return reservation ? reservation.memberId : null;
    },

    waiting(itemId) {
      const item = items.get(itemId);
      return item
        ? queuedHolds(item).map((hold) => hold.memberId)
        : [];
    }
  };
}
