// Exchange and shutdown against references/test-vectors.md (4, 6) and learning/03 worked numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equilibrium, contractY, mrs } from '../js/models/exchange.js';
import { decide, threshold } from '../js/models/shutdown.js';

const near = (got, want, msg, tol = 1e-9) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);

test('vector 4: u = x1 x2, eA=(100,350), eB=(100,50) -> p2=1/2, xA=(137.5,275), xB=(62.5,125)', () => {
  const r = equilibrium({ alphaA: 0.5, alphaB: 0.5, eA: [100, 350], eB: [100, 50] });
  near(r.p2, 0.5, 'p2');
  near(r.A.x, 137.5, 'xA1'); near(r.A.y, 275, 'xA2'); near(r.B.x, 62.5, 'xB1'); near(r.B.y, 125, 'xB2');
  near(r.A.m, 275, 'wealth A'); near(r.B.m, 125, 'wealth B');
  near(r.excess[0], 0, 'clear x'); near(r.excess[1], 0, 'clear y');
});

test('ch03: sqrt(xy), eA=(8,2), eB=(2,8) -> r=1, both (5,5); diagonal is the contract curve', () => {
  const E = { alphaA: 0.5, alphaB: 0.5, eA: [8, 2], eB: [2, 8] };
  const r = equilibrium(E);
  near(r.r, 1, 'r'); near(r.A.x, 5, 'xA'); near(r.A.y, 5, 'yA');
  for (const x of [1, 3.3, 7.5]) near(contractY(E, 10, 10, x), x, `contract y(${x})`);
});

test('ch03: shares 3/4 and 1/4 -> r=1, A=(7.5,2.5); after transfer r=11/7, A=(195/22, 65/14)', () => {
  const before = equilibrium({ alphaA: 0.75, alphaB: 0.25, eA: [8, 2], eB: [2, 8] });
  near(before.r, 1, 'r before'); near(before.A.x, 7.5, 'xA'); near(before.A.y, 2.5, 'yA');
  const after = equilibrium({ alphaA: 0.75, alphaB: 0.25, eA: [8, 6], eB: [2, 4] });
  near(after.r, 11 / 7, 'r after');
  near(after.A.x, 195 / 22, 'xA'); near(after.A.y, 65 / 14, 'yA'); near(after.B.x, 25 / 22, 'xB'); near(after.B.y, 75 / 14, 'yB');
  near(after.mrsA, 11 / 7, 'MRS A = r'); near(after.mrsB, 11 / 7, 'MRS B = r');
  // contract curve passes through the equilibrium allocation
  near(contractY({ alphaA: 0.75, alphaB: 0.25 }, 10, 10, after.A.x), after.A.y, 'equilibrium on contract curve');
  near(mrs(0.75, after.A.x, after.A.y), mrs(0.25, after.B.x, after.B.y), 'MRS equal');
});

test('vector 6: C=100+20+10q+q^2 -> q=(p-10)/2, p* = 10+2*sqrt(20), at p=18 gain -4 so shut down', () => {
  const P = { Fs: 100, Fa: 20, a: 10, b: 1 };
  near(threshold(P), 10 + 2 * Math.sqrt(20), 'threshold'); near(threshold(P), 18.944, 'threshold approx', 1e-4);
  const r = decide(P, 18);
  near(r.qStar, 4, 'candidate q'); near(r.gain, -4, 'incremental profit'); assert.equal(r.regime, 'shutdown'); assert.equal(r.q, 0);
  const s = decide(P, 30);
  assert.equal(s.regime, 'operate'); near(s.q, 10, 'q at 30');
});

test('edge: exactly at the threshold the firm is indifferent, supply is {0, q*}', () => {
  const P = { Fs: 100, Fa: 16, a: 10, b: 1 };
  near(threshold(P), 18, 'ch03 threshold 18');
  const r = decide(P, 18);
  assert.equal(r.regime, 'indifferent'); assert.deepEqual(r.supplySet, [0, 4]);
  near(r.operate, -100, 'operate payoff'); near(r.close, -100, 'close payoff');
  const at20 = decide(P, 20);
  near(at20.q, 5, 'q at 20'); near(at20.operate, -91, 'ch03: earns -91 at p=20');
});
