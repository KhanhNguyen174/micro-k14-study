// Price-taking firm deciding whether to operate. Operating cost
//   C(q) = Fs + Fa + a q + b q^2   (Fs sunk: paid either way; Fa avoidable by closing)
// Closing earns -Fs. Pure functions.

export const cost = ({ Fs, Fa, a, b }, q) => Fs + Fa + a * q + b * q * q;
export const mc = ({ a, b }, q) => a + 2 * b * q;

/** Price at which operating and closing tie: min of average avoidable cost. */
export const threshold = ({ Fa, a, b }) => a + 2 * Math.sqrt(b * Fa);

/** Best decision at price p. regime: 'operate' | 'shutdown' | 'indifferent'. */
export function decide(P, p) {
  const { Fs, Fa, a, b } = P;
  const qStar = p > a ? (p - a) / (2 * b) : 0;
  const operate = p * qStar - cost(P, qStar);
  const close = -Fs;
  const gain = operate - close; // = (p-a)^2/(4b) - Fa on the positive branch
  const tol = 1e-9 * Math.max(1, Math.abs(Fs) + Math.abs(Fa));
  const regime = qStar <= 0 ? 'shutdown' : Math.abs(gain) <= tol ? 'indifferent' : gain > 0 ? 'operate' : 'shutdown';
  return { qStar, operate, close, gain, regime, q: regime === 'operate' ? qStar : 0, supplySet: regime === 'indifferent' ? [0, qStar] : [regime === 'operate' ? qStar : 0] };
}
