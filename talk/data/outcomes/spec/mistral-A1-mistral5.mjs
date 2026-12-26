export function create(clock) {
  const SET_ASIDE_WINDOW = 259_200_000;
  const members = new Set(["ann", "ben", "cem", "dia"]);
  const holds = [];
  let holdSequence = 0;

  function makeItem(id) {
    return {
      id,
      status: "available",
      currentBorrowerId: null,
      setAsideForMemberId: null,
      setAsideExpiresAt: null
    };
  }

  const items = new Map([
    ["saw", makeItem("saw")],
    ["drill", makeItem("drill")]
  ]);

  function now() {
    try {
      const value = Number(clock.now());
      return Number.isFinite(value) ? value : 0;
    } catch {
      return 0;
    }
  }

  function compareHolds(a, b) {
    if (a.createdAt < b.createdAt) return -1;
    if (a.createdAt > b.createdAt) return 1;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  }

  function queuedHolds(itemId) {
    return holds
      .filter((hold) => hold.itemId === itemId && hold.status === "queued")
      .sort(compareHolds);
  }

  function activateSetAside(item, hold, expiresAt) {
    hold.status = "set-aside";
    hold.expiresAt = expiresAt;
    item.status = "set aside";
    item.currentBorrowerId = null;
    item.setAsideForMemberId = hold.memberId;
    item.setAsideExpiresAt = expiresAt;
  }

  function nextHoldId() {
    holdSequence += 1;
    const suffix = String(holdSequence).padStart(12, "0");
    return `00000000-0000-4000-8000-${suffix}`;
  }

  return {
    lend(itemId, memberId) {
      const item = items.get(itemId);
      if (!item || !members.has(memberId)) return false;

      if (item.status === "available") {
        item.status = "lent";
        item.currentBorrowerId = memberId;
        item.setAsideForMemberId = null;
        item.setAsideExpiresAt = null;
        return true;
      }

      if (
        item.status !== "set aside" ||
        item.setAsideForMemberId !== memberId ||
        typeof item.setAsideExpiresAt !== "number" ||
        now() >= item.setAsideExpiresAt
      ) {
        return false;
      }

      const hold = holds.find(
        (candidate) =>
          candidate.itemId === itemId &&
          candidate.memberId === memberId &&
          candidate.status === "set-aside"
      );
      if (!hold) return false;

      hold.status = "fulfilled";
      item.status = "lent";
      item.currentBorrowerId = memberId;
      item.setAsideForMemberId = null;
      item.setAsideExpiresAt = null;
      return true;
    },

    giveBack(itemId) {
      const item = items.get(itemId);
      if (!item || item.status !== "lent") return;

      const returnedAt = now();
      item.currentBorrowerId = null;
      item.setAsideForMemberId = null;
      item.setAsideExpiresAt = null;
      item.status = "available";

      const next = queuedHolds(itemId)[0];
      if (next) {
        activateSetAside(item, next, returnedAt + SET_ASIDE_WINDOW);
      }
    },

    placeHold(memberId, itemId) {
      const item = items.get(itemId);
      if (!item) return 404;
      if (!members.has(memberId)) return 404;
      if (item.status !== "lent") return 400;
      if (item.currentBorrowerId === memberId) return 409;

      const alreadyHolds = holds.some(
        (hold) =>
          hold.itemId === itemId &&
          hold.memberId === memberId &&
          (hold.status === "queued" || hold.status === "set-aside")
      );
      if (alreadyHolds) return 409;

      holds.push({
        id: nextHoldId(),
        itemId,
        memberId,
        createdAt: now(),
        status: "queued",
        expiresAt: null
      });
      return 201;
    },

    tick() {
      const currentTime = now();

      for (const item of items.values()) {
        while (
          item.status === "set aside" &&
          typeof item.setAsideExpiresAt === "number" &&
          item.setAsideExpiresAt <= currentTime
        ) {
          const previousDeadline = item.setAsideExpiresAt;

          for (const hold of holds) {
            if (hold.itemId === item.id && hold.status === "set-aside") {
              hold.status = "expired";
            }
          }

          item.status = "available";
          item.setAsideForMemberId = null;
          item.setAsideExpiresAt = null;

          const next = queuedHolds(item.id)[0];
          if (!next) break;

          activateSetAside(
            item,
            next,
            previousDeadline + SET_ASIDE_WINDOW
          );
        }
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      return item ? item.status : null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      return item && item.status === "set aside"
        ? item.setAsideForMemberId
        : null;
    },

    waiting(itemId) {
      if (!items.has(itemId)) return [];
      return queuedHolds(itemId).map((hold) => hold.memberId);
    }
  };
}
