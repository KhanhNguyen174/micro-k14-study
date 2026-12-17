// Leitner boxes for flashcards. Pure functions: callers pass "now" so tests need no clock.
// A card never seen has no state and counts as due. Box k is reviewed every INTERVALS[k-1] days.
export const INTERVALS = [1, 2, 4, 8, 16];
const pad = (n) => String(n).padStart(2, '0');

/** Local calendar day as YYYY-MM-DD (compares correctly as a string). */
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n)); // Date handles month ends and DST
}

export const isDue = (state, today) => !state || state.due <= today;

/** New state after answering. Right: up one box (max 5). Wrong: back to box 1. */
export function review(state, right, now = new Date()) {
  const box = right ? Math.min(5, (state?.box ?? 1) + 1) : 1; // an unseen card starts in box 1
  return { box, due: addDays(ymd(now), INTERVALS[box - 1]), reviewedAt: now.toISOString() };
}

/** Counts per box (0 = never seen) and how many are due today. */
export function summarize(states, ids, today) {
  const boxes = [0, 0, 0, 0, 0, 0];
  let due = 0;
  for (const id of ids) {
    const s = states[id];
    boxes[s ? s.box : 0]++;
    if (isDue(s, today)) due++;
  }
  return { boxes, due, total: ids.length };
}
