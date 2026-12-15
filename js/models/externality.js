// Negative externality and permits, pure functions.
// Private net marginal benefit MB(q) = A - b q; marginal damage MD(q) = d q.

export function pigou({ A, b, d }) {
  const qP = A / b, qE = A / (b + d), tStar = d * qE;
  const W = (q) => A * q - (b * q * q) / 2 - (d * q * q) / 2; // social surplus
  return { qP, qE, tStar, W, dwlPrivate: W(qE) - W(qP) };
}

/** Outcome under a unit tax t and/or a quota (null = none). */
export function policy({ A, b, d }, { t = 0, quota = null } = {}) {
  let q = Math.max(0, (A - t) / b);
  if (quota != null) q = Math.min(q, quota);
  const { W, qE } = pigou({ A, b, d });
  const profit = A * q - (b * q * q) / 2 - t * q;
  return { q, profit, damage: (d * q * q) / 2, taxRev: t * q, W: W(q), dwl: W(qE) - W(q), shadow: quota != null && quota < (A - t) / b ? A - b * quota - t : 0 };
}

/**
 * Tradable permits for firms with marginal gain MB_i(e) = A_i - B_i e, cap E.
 * Returns the permit price and emissions; firms whose MB(0) is below the price emit zero.
 */
export function permits(firms, E) {
  let active = firms.map((_, i) => i);
  let p = 0;
  for (let it = 0; it < firms.length + 1; it++) {
    const sInv = active.reduce((s, i) => s + 1 / firms[i].B, 0);
    const sAB = active.reduce((s, i) => s + firms[i].A / firms[i].B, 0);
    p = Math.max(0, (sAB - E) / sInv);
    const next = active.filter((i) => firms[i].A > p);
    if (next.length === active.length) break;
    active = next;
  }
  const e = firms.map((f) => Math.max(0, (f.A - p) / f.B));
  return { p, e };
}

/**
 * Voluntary public good (Practice 10): u_i = 10 - h_i + β ln(h_i + h_j), 0 <= h_i <= 10.
 * Best response h_i = max{0, β - h_j}; every pair with h1 + h2 = β is Nash.
 * A utilitarian planner maximizes 20 - H + 2β ln H, so H_E = 2β.
 */
export function publicGood({ beta }) {
  const U = (hi, hj) => 10 - hi + beta * Math.log(hi + hj);
  return { br: (hj) => Math.max(0, beta - hj), HN: beta, HE: 2 * beta, symN: beta / 2, symE: beta, U };
}
