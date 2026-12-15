// Cost minimization for two inputs, pure functions.
// Technologies:
//   cd   f = L^α K^β
//   ces  f = [a L^ρ + (1-a) K^ρ]^{1/ρ}  (ρ < 1, ρ ≠ 0; |ρ| < 1e-9 is treated as the Cobb–Douglas limit L^a K^{1-a})

const isCD = (T) => T.form === 'cd' || Math.abs(T.rho) < 1e-9;
const asCD = (T) => (T.form === 'cd' ? T : { form: 'cd', alpha: T.a, beta: 1 - T.a });

export function output(T, L, K) {
  if (isCD(T)) { const { alpha, beta } = asCD(T); return L ** alpha * K ** beta; }
  return (T.a * L ** T.rho + (1 - T.a) * K ** T.rho) ** (1 / T.rho);
}

/** Capital on the isoquant for output q at labor L (null if L alone cannot reach it, or never). */
export function isoK(T, q, L) {
  if (isCD(T)) { const { alpha, beta } = asCD(T); return L > 0 ? (q / L ** alpha) ** (1 / beta) : null; }
  const inner = (q ** T.rho - T.a * L ** T.rho) / (1 - T.a);
  return inner > 0 ? inner ** (1 / T.rho) : null;
}

/** Labor needed for q with capital fixed at K (short run); Infinity if unreachable. */
export function laborFor(T, q, K) {
  if (q <= 0) return 0;
  if (isCD(T)) { const { alpha, beta } = asCD(T); return K > 0 ? (q / K ** beta) ** (1 / alpha) : Infinity; }
  const inner = (q ** T.rho - (1 - T.a) * K ** T.rho) / T.a;
  if (T.rho > 0) return inner > 0 ? inner ** (1 / T.rho) : 0; // K alone already produces q
  return inner > 0 ? inner ** (1 / T.rho) : Infinity; // ρ<0: K caps output
}

/** Long-run conditional input demands and cost at prices (w, r). Interior tangency. */
export function costMin(T, w, r, q) {
  let k; // K/L
  if (isCD(T)) { const { alpha, beta } = asCD(T); k = (beta * w) / (alpha * r); }
  else k = (((1 - T.a) * w) / (T.a * r)) ** (1 / (1 - T.rho));
  // Along the ray K = kL, output(L, kL) = L^deg · output(1, k); deg = α+β for CD, 1 for CES.
  const deg = isCD(T) ? asCD(T).alpha + asCD(T).beta : 1;
  const L = (q / output(T, 1, k)) ** (1 / deg);
  const K = k * L;
  return { L, K, C: w * L + r * K, ratio: k };
}

export const costLR = (T, w, r, q) => costMin(T, w, r, q).C;
export const costSR = (T, w, r, Kbar, q) => r * Kbar + w * laborFor(T, q, Kbar);

/** Numerical derivative for marginal cost curves. */
export const deriv = (fn, q, h = 1e-5 * Math.max(1, q)) => (fn(q + h) - fn(q - h)) / (2 * h);
