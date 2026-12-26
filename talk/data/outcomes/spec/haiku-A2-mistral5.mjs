export function create(clock) {
  const WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

  const items = new Map([
    ["saw", { id: "saw", status: "ON_SHELF", loanedTo: null }],
    ["drill", { id: "drill", status: "ON_SHELF", loanedTo: null }]
  ]);

  const members = new Map(
    ["ann", "ben", "cem", "dia"].map((id) => [id, { eligible: true }])
  );

  const holds = [];
  let nextOrder = 1;

  function activeHold(itemId) {
    return holds.find(
      (hold) => hold.item_id === itemId && hold.status === "SET_ASIDE"
    ) || null;
  }

  function queueFor(itemId) {
    return holds
      .filter((hold) => hold.item_id === itemId && hold.status === "WAITING")
      .sort((a, b) =>
        (a.placed_at - b.placed_at) || (a.order - b.order)
      );
  }

  function closeHold(hold, status, at, reason) {
    hold.status = status;
    hold.set_aside_until = null;
    hold.closed_at = at;
    hold.close_reason = reason;
  }

  function promoteNext(item, at) {
    for (const hold of queueFor(item.id)) {
      const member = members.get(hold.member_id);

      if (!member || !member.eligible) {
        closeHold(hold, "EXPIRED", at, "INELIGIBLE");
        continue;
      }

      hold.status = "SET_ASIDE";
      hold.set_aside_until = at + WINDOW_MS;
      hold.closed_at = null;
      hold.close_reason = null;

      item.status = "SET_ASIDE";
      item.loanedTo = null;
      return;
    }

    item.status = "ON_SHELF";
    item.loanedTo = null;
  }

  function applyExpiry(itemId, at) {
    const item = items.get(itemId);
    if (!item || item.status !== "SET_ASIDE") return;

    const hold = activeHold(itemId);
    if (
      !hold ||
      hold.set_aside_until === null ||
      at < hold.set_aside_until
    ) {
      return;
    }

    closeHold(hold, "EXPIRED", at, "EXPIRED");
    promoteNext(item, at);
  }

  return {
    lend(itemId, memberId) {
      const at = clock.now();
      const item = items.get(itemId);

      if (item) applyExpiry(itemId, at);
      if (!item || !members.has(memberId)) return false;

      if (item.status === "ON_SHELF") {
        item.status = "ON_LOAN";
        item.loanedTo = memberId;
        return true;
      }

      if (item.status === "SET_ASIDE") {
        const hold = activeHold(itemId);
        if (!hold || hold.member_id !== memberId) return false;

        closeHold(hold, "FULFILLED", at, "FULFILLED");
        item.status = "ON_LOAN";
        item.loanedTo = memberId;
        return true;
      }

      return false;
    },

    giveBack(itemId) {
      const at = clock.now();
      const item = items.get(itemId);
      if (!item) return;

      applyExpiry(itemId, at);
      if (item.status !== "ON_LOAN") return;

      item.loanedTo = null;
      promoteNext(item, at);
    },

    placeHold(memberId, itemId) {
      const at = clock.now();
      const item = items.get(itemId);
      if (!item) return 404;

      applyExpiry(itemId, at);
      if (!members.has(memberId)) return 404;
      if (item.status !== "ON_LOAN") return 409;

      const alreadyHeld = holds.some(
        (hold) =>
          hold.item_id === itemId &&
          hold.member_id === memberId &&
          (hold.status === "WAITING" || hold.status === "SET_ASIDE")
      );

      if (alreadyHeld) return 409;

      const order = nextOrder++;
      const suffix = order.toString(16).padStart(12, "0");

      holds.push({
        id: `00000000-0000-4000-8000-${suffix}`,
        item_id: itemId,
        member_id: memberId,
        status: "WAITING",
        placed_at: at,
        set_aside_until: null,
        closed_at: null,
        close_reason: null,
        order
      });

      return 201;
    },

    tick() {
      const at = clock.now();
      for (const itemId of items.keys()) {
        applyExpiry(itemId, at);
      }
    },

    status(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      applyExpiry(itemId, clock.now());

      if (item.status === "ON_SHELF") return "available";
      if (item.status === "ON_LOAN") return "lent";
      if (item.status === "SET_ASIDE") return "set aside";
      return null;
    },

    heldFor(itemId) {
      const item = items.get(itemId);
      if (!item) return null;

      applyExpiry(itemId, clock.now());
      if (item.status !== "SET_ASIDE") return null;

      const hold = activeHold(itemId);
      return hold ? hold.member_id : null;
    },

    waiting(itemId) {
      if (!items.has(itemId)) return [];

      applyExpiry(itemId, clock.now());
      return queueFor(itemId).map((hold) => hold.member_id);
    }
  };
}
