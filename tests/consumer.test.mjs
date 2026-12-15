// Consumer model against references/test-vectors.md (vectors 1, 2a, 2b, substitutes tie)
// and the worked numbers in learning/01_CONSUMERS_AND_DEMAND.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demand, decompose, incomeFor, utility, icY } from '../js/models/consumer.js';

const near = (got, want, msg, tol = 1e-9) =>
  assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);

test('vector 1: Cobb–Douglas x^{1/3}y^{2/3}, p=(2,1), m=120', () => {
  const P = { form: 'cd', a: 1 / 3, b: 2 / 3, p1: 2, p2: 1, m: 120, cap: null };
  const d = demand(P);
  near(d.x, 20, 'x'); near(d.y, 80, 'y');
  assert.equal(d.regime, 'interior');
  near(d.mrs, 2, 'MRS = price ratio at interior optimum');
});

test('vector 1: cap x <= 10 binds, MRS = y/(2x) = 5 != 2', () => {
  const d = demand({ form: 'cd', a: 1 / 3, b: 2 / 3, p1: 2, p2: 1, m: 120, cap: 10 });
  near(d.x, 10, 'x'); near(d.y, 100, 'y');
  assert.equal(d.regime, 'cap');
  near(d.mrs, 5, 'MRS'); near(d.priceRatio, 2, 'p1/p2');
});

test('cap that does not bind leaves demand unchanged', () => {
  const d = demand({ form: 'cd', a: 1 / 3, b: 2 / 3, p1: 2, p2: 1, m: 120, cap: 25 });
  near(d.x, 20, 'x'); assert.equal(d.regime, 'interior');
});

test('vector 2a: substitutes 2x+y, p=(3,2), m=60 -> (20,0)', () => {
  const d = demand({ form: 'subs', a: 2, b: 1, p1: 3, p2: 2, m: 60, cap: null });
  near(d.x, 20, 'x'); near(d.y, 0, 'y'); assert.equal(d.regime, 'corner-x');
});

test('vector 2b: complements min{2x,y}, p=(3,2), m=60 -> (60/7, 120/7)', () => {
  const d = demand({ form: 'comp', a: 2, b: 1, p1: 3, p2: 2, m: 60, cap: null });
  near(d.x, 60 / 7, 'x'); near(d.y, 120 / 7, 'y'); assert.equal(d.regime, 'kink');
  assert.equal(d.mrs, null, 'MRS undefined at the kink');
});

test('edge: substitutes tie a/p1 = b/p2 -> every budget point optimal', () => {
  const P = { form: 'subs', a: 2, b: 1, p1: 2, p2: 1, m: 10, cap: null };
  const d = demand(P);
  assert.equal(d.regime, 'tie');
  assert.deepEqual(d.xRange, [0, 5]);
  near(utility(P, 0, 10), utility(P, 5, 0), 'both corners give equal utility');
  near(2 * d.x + d.y, 10, 'representative point on budget line');
  const capped = demand({ ...P, cap: 3 });
  assert.deepEqual(capped.xRange, [0, 3]);
});

test('ch01 §4 quasilinear x + ln y, p=(1,1): y=1 when m>=1; y=m, x=0 when m<1', () => {
  const P = { form: 'ql', a: 1, b: 1, p1: 1, p2: 1, cap: null };
  const r = demand({ ...P, m: 5 });
  near(r.y, 1, 'y'); near(r.x, 4, 'x'); assert.equal(r.regime, 'interior');
  const s = demand({ ...P, m: 0.4 });
  near(s.y, 0.4, 'y'); near(s.x, 0, 'x'); assert.equal(s.regime, 'corner-y');
});

test('ch01 §7 numerical check: sqrt(xy), p=(4,1), m=80 -> (10,40), u=20', () => {
  const d = demand({ form: 'cd', a: 0.5, b: 0.5, p1: 4, p2: 1, m: 80, cap: null });
  near(d.x, 10, 'x'); near(d.y, 40, 'y'); near(d.u, 20, 'u');
});

test('ch01 §7.1 three budgets: A=(12,12), B=(3,12), S=(7.5,30), H=(6,24)', () => {
  const P = { form: 'cd', a: 0.5, b: 0.5, p1: 1, p2: 1, m: 24, cap: null };
  const r = decompose(P, 4);
  near(r.A.x, 12, 'A.x'); near(r.A.y, 12, 'A.y'); near(r.A.u, 12, 'A.u');
  near(r.B.x, 3, 'B.x'); near(r.B.y, 12, 'B.y'); near(r.B.u, 6, 'B.u');
  near(r.mS, 60, 'Slutsky income'); near(r.S.x, 7.5, 'S.x'); near(r.S.y, 30, 'S.y'); near(r.S.u, 15, 'S.u');
  near(r.mH, 48, 'Hicks income', 1e-9); near(r.H.x, 6, 'H.x', 1e-9); near(r.H.y, 24, 'H.y', 1e-9);
  near(r.total, -9, 'total');
  near(r.slutsky.sub, -4.5, 'Slutsky SE'); near(r.slutsky.inc, -4.5, 'Slutsky IE');
  near(r.hicks.sub, -6, 'Hicks SE', 1e-9); near(r.hicks.inc, -3, 'Hicks IE', 1e-9);
});

test('ch01 §8 welfare: sqrt(xy), m=100, p (1,1)->(4,1): CV=100, EV=50', () => {
  const P0 = { form: 'cd', a: 0.5, b: 0.5, p1: 1, p2: 1, m: 100, cap: null };
  const u0 = demand(P0).u, u1 = demand({ ...P0, p1: 4 }).u;
  near(u0, 50, 'u0'); near(u1, 25, 'u1');
  near(incomeFor({ ...P0, p1: 4 }, u0) - 100, 100, 'CV', 1e-9);
  near(100 - incomeFor(P0, u1), 50, 'EV', 1e-9);
});

test('indifference curve passes through the optimum', () => {
  const P = { form: 'cd', a: 1 / 3, b: 2 / 3, p1: 2, p2: 1, m: 120, cap: null };
  const d = demand(P);
  near(icY(P, d.u, d.x), d.y, 'IC at x*');
});
