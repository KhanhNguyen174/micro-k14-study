// KKT for max a·ln(1+x) + y  s.t.  p x + y <= m,  x <= c,  x, y >= 0  (chapter 0, §8.2).
// Multipliers: λ budget, μ cap, α for x >= 0, β for y >= 0 (convention of the chapter).

export function solve({ a, p, m, c = Infinity }) {
  const x0 = Math.max(0, a / p - 1); // interior tangency, ignoring budget and cap
  const xb = m / p;
  const x = Math.min(x0, xb, c);
  const y = m - p * x;
  const ux = a / (1 + x);
  const tol = 1e-12;
  let regime, lam = 1, mu = 0, alpha = 0, beta = 0;
  if (x <= tol) {
    regime = 'only-y'; alpha = p - ux; // λ = 1 from the y-equation
  } else if (c < Math.min(x0, xb) - tol && Math.abs(x - c) <= tol) {
    regime = 'cap'; mu = ux - p; // y > 0 so λ = 1
  } else if (y <= tol * Math.max(1, m)) {
    regime = 'only-x'; lam = ux / p; beta = lam - 1;
  } else {
    regime = 'both';
  }
  return { x, y, u: a * Math.log(1 + x) + y, x0, xb, lam, mu, alpha, beta, regime, slack: { budget: m - p * x - y, cap: c - x, x, y } };
}

/** Utility along the budget line, y = m - p x (the chapter's F(x)). */
export const along = ({ a, p, m }, x) => a * Math.log(1 + x) + m - p * x;
