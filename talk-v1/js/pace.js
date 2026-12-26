// Time on stage, counted to the end of the slot: a late start does not move the next speaker.
const DAY = 864e5;

// 'HH:MM' as a moment close to `now`: today, or tomorrow for a slot that runs past midnight.
export function endOf(time, now) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || ''); if (!m) return null;
  const end = new Date(now).setHours(Number(m[1]), Number(m[2]), 0, 0); return end < now - DAY / 2 ? end + DAY : end;
}

// All durations in seconds. `here` and `after` are the planned minutes of this scene and of the scenes that follow.
// `spare` is what the plan leaves over; below zero, that much has to be cut.
export function pace({ now, end, inScene = 0, here, after }) {
  const left = (end - now) / 1000; return { left, spare: left - after - Math.max(0, here - inScene) };
}

// What the speaker should do: 1 faster, -1 slower, 0 keep going. `reserve` is the time kept free for questions.
export function tempo({ spare, reserve }) {
  if (spare < -30) return { dir: 1, by: -spare }; if (spare - reserve > 120) return { dir: -1, by: spare - reserve }; return { dir: 0, by: 0 };
}

export function typedTime(digits) { const d = digits.padStart(4, '0'), t = `${d.slice(0, 2)}:${d.slice(2)}`; return digits.length > 2 && endOf(t, 0) !== null ? t : null; }
