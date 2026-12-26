export function create(clock) {
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  const members = new Set(["ann", "ben", "cem", "dia"]);
  const tools = new Map();

  for (const id of ["saw", "drill"]) {
    tools.set(id, {
      id,
      name: id,
      status: "available",
      currentBorrowerId: null,
      reservedForMemberId: null,
      reservedUntil: null,
    });
  }

  const holds = new Map();
  let nextHoldNumber = 1;
  let nextSequence = 1;

  function oldestQueued(toolId) {
    let oldest = null;
    for (const hold of holds.values()) {
      if (hold.toolId !== toolId || hold.status !== "queued") continue;
      if (
        oldest === null ||
        hold.createdAt < oldest.createdAt ||
        (hold.createdAt === oldest.createdAt && hold.sequence < oldest.sequence)
      ) {
        oldest = hold;
      }
    }
    return oldest;
  }

  function clearReservation(tool) {
    tool.reservedForMemberId = null;
    tool.reservedUntil = null;
  }

  function applyQueue(tool, effectiveNow) {
    const next = oldestQueued(tool.id);

    if (next !== null) {
      const reservedUntil = effectiveNow + THREE_DAYS_MS;
      next.status = "reserved";
      next.reservedUntil = reservedUntil;

      tool.status = "reserved";
      tool.currentBorrowerId = null;
      tool.reservedForMemberId = next.memberId;
      tool.reservedUntil = reservedUntil;
      return true;
    }

    tool.status = "available";
    tool.currentBorrowerId = null;
    clearReservation(tool);
    return false;
  }

  function expireDue(now) {
    for (const tool of tools.values()) {
      while (
        tool.status === "reserved" &&
        tool.reservedUntil !== null &&
        tool.reservedUntil <= now
      ) {
        const dueAt = tool.reservedUntil;

        let reservedHold = null;
        for (const hold of holds.values()) {
          if (
            hold.toolId === tool.id &&
            hold.status === "reserved" &&
            hold.memberId === tool.reservedForMemberId
          ) {
            reservedHold = hold;
            break;
          }
        }

        if (reservedHold === null) {
          for (const hold of holds.values()) {
            if (hold.toolId === tool.id && hold.status === "reserved") {
              reservedHold = hold;
              break;
            }
          }
        }

        if (reservedHold !== null) {
          reservedHold.status = "expired";
        }

        tool.reservedForMemberId = null;
        tool.reservedUntil = null;

        const promoted = applyQueue(tool, dueAt);
        if (!promoted) break;
      }
    }
  }

  function hasActiveHold(toolId, memberId) {
    for (const hold of holds.values()) {
      if (
        hold.toolId === toolId &&
        hold.memberId === memberId &&
        (hold.status === "queued" || hold.status === "reserved")
      ) {
        return true;
      }
    }
    return false;
  }

  function fulfillReservedHold(toolId, memberId) {
    for (const hold of holds.values()) {
      if (
        hold.toolId === toolId &&
        hold.memberId === memberId &&
        hold.status === "reserved"
      ) {
        hold.status = "fulfilled";
        return;
      }
    }
  }

  return {
    lend(itemId, memberId) {
      const now = clock.now();
      expireDue(now);

      const tool = tools.get(itemId);
      if (!tool || !members.has(memberId)) return false;

      if (tool.status === "available") {
        tool.status = "lent";
        tool.currentBorrowerId = memberId;
        clearReservation(tool);
        return true;
      }

      if (tool.status === "reserved") {
        if (tool.reservedForMemberId !== memberId) return false;

        fulfillReservedHold(tool.id, memberId);
        tool.status = "lent";
        tool.currentBorrowerId = memberId;
        clearReservation(tool);
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const now = clock.now();
      expireDue(now);

      const tool = tools.get(itemId);
      if (!tool || tool.status !== "lent") return;

      tool.currentBorrowerId = null;
      applyQueue(tool, now);
    },

    placeHold(memberId, itemId) {
      const now = clock.now();
      expireDue(now);

      if (!members.has(memberId) || !tools.has(itemId)) return 404;

      const tool = tools.get(itemId);
      if (tool.status !== "lent") return 409;
      if (hasActiveHold(itemId, memberId)) return 409;

      const id = `hold-${nextHoldNumber++}`;
      holds.set(id, {
        id,
        toolId: itemId,
        memberId,
        createdAt: now,
        status: "queued",
        reservedUntil: null,
        sequence: nextSequence++,
      });

      return 201;
    },

    tick() {
      expireDue(clock.now());
    },

    status(itemId) {
      expireDue(clock.now());

      const tool = tools.get(itemId);
      if (!tool) return null;
      if (tool.status === "reserved") return "set aside";
      return tool.status;
    },

    heldFor(itemId) {
      expireDue(clock.now());

      const tool = tools.get(itemId);
      if (!tool || tool.status !== "reserved") return null;
      return tool.reservedForMemberId;
    },

    waiting(itemId) {
      expireDue(clock.now());

      if (!tools.has(itemId)) return [];

      const queued = [];
      for (const hold of holds.values()) {
        if (hold.toolId === itemId && hold.status === "queued") {
          queued.push(hold);
        }
      }

      queued.sort((a, b) => {
        if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
        return a.sequence - b.sequence;
      });

      return queued.map((hold) => hold.memberId);
    },
  };
}
