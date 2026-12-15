// Expected utility, certainty equivalent, risk premium and insurance demand. Pure functions.
// Utility kinds: sqrt, ln, crra (parameter g = relative risk aversion), cara (parameter g = absolute).

export function U({ kind, g = 2 }) {
  switch (kind) {
    case 'sqrt': return { u: (w) => Math.sqrt(w), du: (w) => 0.5 / Math.sqrt(w), inv: (v) => v * v, A: (w) => 1 / (2 * w) };
    case 'ln': return { u: Math.log, du: (w) => 1 / w, inv: Math.exp, A: (w) => 1 / w };
    case 'crra':
      if (Math.abs(g - 1) < 1e-12) return U({ kind: 'ln' });
      return { u: (w) => w ** (1 - g) / (1 - g), du: (w) => w ** -g, inv: (v) => ((1 - g) * v) ** (1 / (1 - g)), A: (w) => g / w };
    case 'cara': return { u: (w) => -Math.exp(-g * w) / g, du: (w) => Math.exp(-g * w), inv: (v) => -Math.log(-g * v) / g, A: () => g };
    default: throw new Error(`unknown utility ${kind}`);
  }
}

/** Lottery: outcomes [{w, p}]. */
export function evaluate(spec, outcomes) {
  const f = U(spec);
  const EW = outcomes.reduce((s, o) => s + o.p * o.w, 0);
  const EU = outcomes.reduce((s, o) => s + o.p * f.u(o.w), 0);
  const CE = f.inv(EU);
  return { EW, EU, CE, RP: EW - CE, A: f.A(EW), R: EW * f.A(EW) };
}

/**
 * Insurance: wealth w, loss D with probability s, premium k per dollar of cover x in [0, D].
 * Expected utility is concave in x, so bisection on its derivative finds the optimum.
 */
export function insurance(spec, { w, D, s, k }) {
  const f = U(spec);
  const wg = (x) => w - k * x, wb = (x) => w - D + (1 - k) * x;
  const dEU = (x) => -(1 - s) * k * f.du(wg(x)) + s * (1 - k) * f.du(wb(x));
  let x;
  if (dEU(0) <= 0) x = 0;
  else if (dEU(D) >= 0) x = D;
  else {
    let lo = 0, hi = D;
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (dEU(m) > 0) lo = m; else hi = m; }
    x = (lo + hi) / 2;
  }
  const EU = (1 - s) * f.u(wg(x)) + s * f.u(wb(x));
  const none = evaluate(spec, [{ w, p: 1 - s }, { w: w - D, p: s }]);
  return { x, wg: wg(x), wb: wb(x), EU, premium: k * x, maxFullPremium: w - none.CE, fair: s, none };
}
