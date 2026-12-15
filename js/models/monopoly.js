// Market power, pure functions. Linear demand p = a - bQ, constant MC c (+ per-unit tax t).

export function linear({ a, b, c, t = 0 }) {
  const m = c + t; // seller's effective marginal cost
  const QM = Math.max(0, (a - m) / (2 * b));
  const pM = a - b * QM;
  const QE = Math.max(0, (a - c) / b); // efficient benchmark uses true MC (tax is a transfer)
  const cs = (b * QM * QM) / 2;
  const profit = (pM - m) * QM;
  const taxRev = t * QM;
  const tsE = ((a - c) * QE) / 2;
  const tsM = cs + profit + taxRev;
  const elasticity = QM > 0 ? -(1 / b) * (pM / QM) : null;
  return { QM, pM, profit, cs, taxRev, QE, pE: c, tsE, tsM, dwl: tsE - tsM, mr: (Q) => a - 2 * b * Q, elasticity, lerner: pM > 0 ? (pM - m) / pM : null };
}

/** One owner, two plants with C_i = k_i q_i^2, demand p = a - bQ. Interior: MR(Q) = MC_i. */
export function twoPlants({ a, b, k1, k2 }) {
  const H = 1 / (2 * k1) + 1 / (2 * k2); // dQ/dm along the joint MC
  const m = a / (1 + 2 * b * H); // common marginal cost = MR
  const q1 = m / (2 * k1), q2 = m / (2 * k2), Q = q1 + q2, p = a - b * Q;
  const cost = k1 * q1 * q1 + k2 * q2 * q2;
  return { q1, q2, Q, p, m, revenue: p * Q, cost, profit: p * Q - cost, jointMC: (QQ) => QQ / H };
}

/** Third-degree discrimination with constant-elasticity groups Q_i = A_i p^{-e_i}, e_i > 1. */
export function groups({ c, e1, e2, A1 = 100, A2 = 100 }) {
  const g = (e, A) => { const p = (c * e) / (e - 1); return { p, Q: A * p ** -e, lerner: 1 / e }; };
  return { g1: g(e1, A1), g2: g(e2, A2) };
}

/** Monopsony: output price P, f(L) = A ln L, inverse labor supply w(L) = w0 + s L. */
export function monopsony({ A, P, w0, s }) {
  const L = (-w0 + Math.sqrt(w0 * w0 + 8 * s * P * A)) / (4 * s); // P A / L = w0 + 2 s L
  const LC = (-w0 + Math.sqrt(w0 * w0 + 4 * s * P * A)) / (2 * s); // P A / L = w0 + s L
  return { L, w: w0 + s * L, me: w0 + 2 * s * L, LC, wC: w0 + s * LC, mrp: (x) => (P * A) / x };
}
