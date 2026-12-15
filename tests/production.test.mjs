// Production (vector 3, learning/02) and market power (vectors 5, 7; learning/04).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costMin, costSR, costLR, isoK, laborFor, output, deriv } from '../js/models/production.js';
import { linear, twoPlants, groups, monopsony } from '../js/models/monopoly.js';

const near = (got, want, msg, tol = 1e-9) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);
const SQRT = { form: 'cd', alpha: 0.5, beta: 0.5 };

test('vector 3 long run: sqrt(LK), w=36, r=9 -> L=q/2, K=2q, C=36q', () => {
  for (const q of [1, 8, 13.5]) {
    const r = costMin(SQRT, 36, 9, q);
    near(r.L, q / 2, `L(${q})`); near(r.K, 2 * q, `K(${q})`); near(r.C, 36 * q, `C(${q})`);
    near(output(SQRT, r.L, r.K), q, 'on isoquant');
  }
});

test('vector 3 short run: K=16 -> C=144+9/4 q^2, MC=9/2 q, gap = 9/4 (q-8)^2', () => {
  for (const q of [2, 8, 12]) {
    near(costSR(SQRT, 36, 9, 16, q), 144 + 2.25 * q * q, `C_SR(${q})`);
    near(deriv((x) => costSR(SQRT, 36, 9, 16, x), q), 4.5 * q, `MC_SR(${q})`, 1e-6);
    near(costSR(SQRT, 36, 9, 16, q) - costLR(SQRT, 36, 9, q), 2.25 * (q - 8) ** 2, `gap(${q})`);
  }
  near(laborFor(SQRT, 8, 16), 4, 'L at q=8');
});

test('formula sheet: sqrt(LK) general prices L=q sqrt(r/w), K=q sqrt(w/r), C=2q sqrt(wr)', () => {
  const r = costMin(SQRT, 5, 20, 3);
  near(r.L, 3 * Math.sqrt(20 / 5), 'L'); near(r.K, 3 * Math.sqrt(5 / 20), 'K'); near(r.C, 6 * Math.sqrt(100), 'C');
});

test('ch02 CES rho=1/2: a 10% rise in w/r multiplies K/L by 1.21; isoquant consistent', () => {
  const T = { form: 'ces', a: 0.4, rho: 0.5 };
  const base = costMin(T, 10, 10, 5), up = costMin(T, 11, 10, 5);
  near(up.ratio / base.ratio, 1.21, 'K/L ratio change');
  near(output(T, base.L, base.K), 5, 'on isoquant');
  near(isoK(T, 5, base.L), base.K, 'isoK');
  // rho -> 0 behaves like Cobb–Douglas L^a K^(1-a)
  const lim = costMin({ form: 'ces', a: 0.5, rho: 0 }, 36, 9, 4);
  near(lim.C, 144, 'CES limit = Cobb–Douglas cost');
});

test('ch04 cinema: p=120-2Q, MC=24 -> Q=24, p=72, profit 1152, CS 576, DWL 576, elasticity -1.5', () => {
  const r = linear({ a: 120, b: 2, c: 24 });
  near(r.QM, 24, 'Q'); near(r.pM, 72, 'p'); near(r.profit, 1152, 'profit'); near(r.cs, 576, 'CS');
  near(r.QE, 48, 'Q efficient'); near(r.tsE, 2304, 'TS efficient'); near(r.dwl, 576, 'DWL');
  near(r.elasticity, -1.5, 'elasticity'); near(r.lerner, 2 / 3, 'Lerner');
  const taxed = linear({ a: 120, b: 2, c: 24, t: 12 });
  near(taxed.QM, 21, 'taxed Q'); near(taxed.pM, 78, 'taxed price');
});

test('vector 7 monopoly: p=100-Q, c=20 -> Q=40, p=60, profit 1600, DWL 800', () => {
  const r = linear({ a: 100, b: 1, c: 20 });
  near(r.QM, 40, 'Q'); near(r.pM, 60, 'p'); near(r.profit, 1600, 'profit'); near(r.dwl, 800, 'DWL');
});

test('ch04 two plants: C1=q^2, C2=2q^2, p=100-Q -> q=(20,10), p=70, revenue 2100, cost 600', () => {
  const r = twoPlants({ a: 100, b: 1, k1: 1, k2: 2 });
  near(r.q1, 20, 'q1'); near(r.q2, 10, 'q2'); near(r.p, 70, 'p'); near(r.revenue, 2100, 'revenue'); near(r.cost, 600, 'cost');
  near(r.jointMC(30), 40, 'joint MC = 4Q/3 at 30');
});

test('ch04 groups: c=12, elasticities 2 and 4 -> prices 24 and 16', () => {
  const r = groups({ c: 12, e1: 2, e2: 4 });
  near(r.g1.p, 24, 'p1'); near(r.g2.p, 16, 'p2');
});

test('vector 5 monopsony: f=30 ln L, p=5, w=5+L/2 -> L=10, w=10; competitive L=-5+sqrt(325), w≈11.51', () => {
  const r = monopsony({ A: 30, P: 5, w0: 5, s: 0.5 });
  near(r.L, 10, 'L'); near(r.w, 10, 'w'); near(r.me, 15, 'marginal expenditure');
  near(r.LC, -5 + Math.sqrt(325), 'L competitive'); near(r.LC, 13.03, 'L competitive approx', 1e-3); near(r.wC, 11.51, 'w competitive approx', 1e-3);
});
