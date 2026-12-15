// Consumer choice, pure functions (no DOM). Two goods x (horizontal), y (vertical).
// Forms:
//   cd    u = x^a y^b                (Cobb–Douglas)
//   subs  u = a x + b y              (perfect substitutes)
//   comp  u = min{a x, b y}          (perfect complements)
//   ql    u = x + b ln y             (quasilinear, x is the linear good)
// Optional availability cap x <= cap (null = no cap).

const EPS = 1e-12;
const close = (u, v) => Math.abs(u - v) <= EPS * Math.max(1, Math.abs(u), Math.abs(v));

export const FORMS = {
  cd: { label: 'Cobb–Douglas', tex: 'u=x^{a}y^{b}' },
  subs: { label: 'Perfect substitutes', tex: 'u=ax+by' },
  comp: { label: 'Perfect complements', tex: 'u=\\min\\{ax,\\,by\\}' },
  ql: { label: 'Quasilinear', tex: 'u=x+b\\ln y' },
};

export function utility({ form, a, b }, x, y) {
  switch (form) {
    case 'cd': return x ** a * y ** b;
    case 'subs': return a * x + b * y;
    case 'comp': return Math.min(a * x, b * y);
    case 'ql': return x + b * Math.log(y);
    default: throw new Error(`unknown form ${form}`);
  }
}

// |slope| of the indifference curve, u_x/u_y. null where undefined (Leontief kink).
export function mrs({ form, a, b }, x, y) {
  switch (form) {
    case 'cd': return (a * y) / (b * x);
    case 'subs': return a / b;
    case 'comp': return close(a * x, b * y) ? null : a * x < b * y ? Infinity : 0;
    case 'ql': return y / b;
    default: return null;
  }
}

function unconstrained({ form, a, b, p1, p2, m }) {
  switch (form) {
    case 'cd':
      return { x: (a / (a + b)) * (m / p1), y: (b / (a + b)) * (m / p2), regime: 'interior' };
    case 'subs': {
      const rx = a / p1, ry = b / p2;
      if (close(rx, ry)) return { x: m / (2 * p1), y: m / (2 * p2), regime: 'tie', xRange: [0, m / p1] };
      return rx > ry ? { x: m / p1, y: 0, regime: 'corner-x' } : { x: 0, y: m / p2, regime: 'corner-y' };
    }
    case 'comp': {
      const d = b * p1 + a * p2;
      return { x: (b * m) / d, y: (a * m) / d, regime: 'kink' };
    }
    case 'ql': {
      const y = (b * p1) / p2;
      if (p2 * y >= m) return { x: 0, y: m / p2, regime: 'corner-y' };
      return { x: (m - p2 * y) / p1, y, regime: 'interior' };
    }
    default: throw new Error(`unknown form ${form}`);
  }
}

/** Marshallian demand with optional cap x <= cap. */
export function demand(P) {
  const { p1, p2, m, cap } = P;
  let r = unconstrained(P);
  if (cap != null && cap >= 0) {
    if (r.regime === 'tie') {
      const hi = Math.min(r.xRange[1], cap);
      const x = hi / 2;
      r = { x, y: (m - p1 * x) / p2, regime: 'tie', xRange: [0, hi] };
    } else if (r.x > cap + EPS) {
      // Quasiconcave u: along the budget line utility rises toward the unconstrained optimum,
      // so the best feasible point is the cap; the rest of the budget buys y.
      r = { x: cap, y: (m - p1 * cap) / p2, regime: 'cap' };
    }
  }
  const u = utility(P, r.x, r.y);
  return { ...r, u, mrs: mrs(P, r.x, r.y), priceRatio: p1 / p2 };
}

/** Indifference curve: y on level set u at horizontal coordinate x (null if none). */
export function icY({ form, a, b }, u, x) {
  switch (form) {
    case 'cd': return x > 0 ? (u / x ** a) ** (1 / b) : null;
    case 'subs': { const y = (u - a * x) / b; return y >= 0 ? y : null; }
    case 'comp': return a * x >= u - EPS ? u / b : null; // vertical part drawn separately
    case 'ql': return Math.exp((u - x) / b);
    default: return null;
  }
}

/** Smallest income that reaches utility u at the prices in P (bisection on demand). */
export function incomeFor(P, u) {
  const at = (m) => demand({ ...P, m }).u;
  let lo = 0, hi = Math.max(1, P.m);
  for (let k = 0; at(hi) < u; k++) { hi *= 2; if (k > 200) return Infinity; }
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (at(mid) >= u) hi = mid; else lo = mid;
    if (hi - lo <= 1e-13 * hi) break;
  }
  return hi;
}

/**
 * Finite decomposition of a change in p1 (Δp1), Slutsky and Hicks.
 * A: old choice. B: new choice at old income. S: choice when income makes A just affordable.
 * H: cheapest way to reach the old utility at new prices.
 */
export function decompose(P, p1New) {
  const A = demand(P);
  const Pn = { ...P, p1: p1New };
  const B = demand(Pn);
  const mS = p1New * A.x + P.p2 * A.y;
  const S = demand({ ...Pn, m: mS });
  const mH = incomeFor(Pn, A.u);
  const H = demand({ ...Pn, m: mH });
  return {
    A, B, S, H, mS, mH,
    total: B.x - A.x,
    slutsky: { sub: S.x - A.x, inc: B.x - S.x },
    hicks: { sub: H.x - A.x, inc: B.x - H.x },
  };
}

/** Demand curve x(p1) holding p2, m (and cap) fixed. */
export function demandCurve(P, p1s) {
  return p1s.map((p1) => ({ p1, x: demand({ ...P, p1 }).x }));
}
