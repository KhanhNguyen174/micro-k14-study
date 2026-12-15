// Quantity competition with inverse demand p = a - b Q and constant unit costs. Pure functions.

const pos = (v) => Math.max(0, v);

export const price = ({ a, b }, Q) => Math.max(0, a - b * Q);

/** Best response of a firm with unit cost c to rival output qr. */
export const br = ({ a, b }, c, qr) => pos((a - c - b * qr) / (2 * b));

/**
 * Two-firm Cournot with c1, c2. Interior formula when both active; otherwise the
 * corner where one firm produces zero (checked against its own best response).
 */
export function cournot2(P) {
  const { a, b, c1, c2 } = P;
  let q1 = (a - 2 * c1 + c2) / (3 * b);
  let q2 = (a - 2 * c2 + c1) / (3 * b);
  let regime = 'interior';
  if (q2 <= 0 && q1 > 0) { q2 = 0; q1 = br(P, c1, 0); regime = 'firm2-out'; }
  else if (q1 <= 0 && q2 > 0) { q1 = 0; q2 = br(P, c2, 0); regime = 'firm1-out'; }
  else if (q1 <= 0 && q2 <= 0) { q1 = 0; q2 = 0; regime = 'none'; }
  const Q = q1 + q2, p = price(P, Q);
  return { q1, q2, Q, p, pi1: (p - c1) * q1, pi2: (p - c2) * q2, regime };
}

/** n identical firms, common cost c. */
export function cournotN({ a, b }, c, n) {
  const q = pos((a - c) / (b * (n + 1)));
  const Q = n * q, p = a - b * Q;
  return { q, Q, p, pi: (p - c) * q };
}

/**
 * Stackelberg, firm 1 leads. The leader maximizes along the follower's best response,
 * comparing the branch where the follower is active with the branch that deters it.
 */
export function stackelberg(P) {
  const { a, b, c1, c2 } = P;
  const profit1 = (q1) => (price(P, q1 + br(P, c2, q1)) - c1) * q1;
  const deter = pos((a - c2) / b); // smallest q1 with follower output zero
  const candidates = [0, Math.min(deter, pos((a - 2 * c1 + c2) / (2 * b))), Math.max(deter, pos((a - c1) / (2 * b)))];
  let q1 = 0, best = -Infinity;
  for (const c of candidates) { const v = profit1(c); if (v > best + 1e-12) { best = v; q1 = c; } }
  const q2 = br(P, c2, q1), Q = q1 + q2, p = price(P, Q);
  return { q1, q2, Q, p, pi1: (p - c1) * q1, pi2: (p - c2) * q2, deterred: q2 === 0 && q1 > 0 };
}

export function monopoly({ a, b }, c) {
  const q = pos((a - c) / (2 * b)), p = a - b * q;
  return { Q: q, p, pi: (p - c) * q };
}

export function competitive({ a, b }, c) {
  const Q = pos((a - c) / b);
  return { Q, p: a - b * Q, pi: 0 };
}

/** Surplus for a market outcome (Q, p) with total production cost `cost`. */
export function surplus({ a, b }, Q, p, cost) {
  const cs = (b * Q * Q) / 2;
  const revenue = p * Q;
  const ps = revenue - cost;
  return { cs, ps, ts: cs + ps };
}

/** Compare structures with a common unit cost c (as in Practice problem 7). */
export function compare(P, c) {
  const M = monopoly(P, c), C = cournot2({ ...P, c1: c, c2: c }), S = stackelberg({ ...P, c1: c, c2: c }), K = competitive(P, c);
  const row = (name, Q, p, profits) => ({ name, Q, p, profits, ...surplus(P, Q, p, c * Q) });
  const rows = [
    row('monopoly', M.Q, M.p, [M.pi]),
    row('cournot', C.Q, C.p, [C.pi1, C.pi2]),
    row('stackelberg', S.Q, S.p, [S.pi1, S.pi2]),
    row('competitive', K.Q, K.p, [0]),
  ];
  const tsMax = rows[3].ts;
  rows.forEach((r) => (r.dwl = tsMax - r.ts));
  return rows;
}
