// Games and oligopoly against references/test-vectors.md (7, 8) and learning/05 worked numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nash, pureNash, mixed2x2, isDegenerate } from '../js/models/games.js';
import { cournot2, cournotN, stackelberg, compare, br } from '../js/models/cournot.js';

const near = (got, want, msg, tol = 1e-9) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);

test('vector 8: Opera/Football has two pure NE and one mixed with p=2/3, q=1/3, payoffs 2/3', () => {
  const A = [[2, 0], [0, 1]], B = [[1, 0], [0, 2]];
  const pure = pureNash(A, B).map((e) => [e.i, e.j]);
  assert.deepEqual(pure, [[0, 0], [1, 1]]);
  const all = nash(A, B);
  assert.equal(all.length, 3);
  const mix = all.find((e) => !e.pure);
  near(mix.p[0], 2 / 3, 'P(A plays O)'); near(mix.q[0], 1 / 3, 'P(B plays O)');
  near(mix.payoff[0], 2 / 3, 'row payoff'); near(mix.payoff[1], 2 / 3, 'column payoff');
  const m = mixed2x2(A, B);
  near(m.x, 2 / 3, 'x'); near(m.y, 1 / 3, 'y'); assert.ok(m.interior);
});

test('ch05 standards game: (A,A), (B,B) pure; mixed x=2/3, y=1/4; payoffs 3/4 and 4/3', () => {
  const A = [[3, 0], [0, 1]], B = [[2, 0], [0, 4]];
  const mix = nash(A, B).find((e) => !e.pure);
  near(mix.p[0], 2 / 3, 'x'); near(mix.q[0], 1 / 4, 'y');
  near(mix.payoff[0], 3 / 4, 'row'); near(mix.payoff[1], 4 / 3, 'column');
});

test('edge: matching pennies has only the mixed equilibrium (1/2, 1/2)', () => {
  const A = [[1, -1], [-1, 1]], B = [[-1, 1], [1, -1]];
  assert.equal(pureNash(A, B).length, 0);
  const all = nash(A, B);
  assert.equal(all.length, 1);
  near(all[0].p[0], 0.5, 'p'); near(all[0].q[0], 0.5, 'q');
});

test('ch05 price-cutting dilemma: unique NE (cut, cut) with (1,1)', () => {
  const A = [[3, 0], [4, 1]], B = [[3, 4], [0, 1]];
  const all = nash(A, B);
  assert.equal(all.length, 1);
  assert.deepEqual(all[0].p, [0, 1]); assert.deepEqual(all[0].payoff, [1, 1]);
  assert.equal(isDegenerate(A, B), false);
});

test('3x3 rock-paper-scissors: unique mixed NE (1/3 each)', () => {
  const A = [[0, -1, 1], [1, 0, -1], [-1, 1, 0]];
  const B = A.map((r) => r.map((x) => -x));
  const all = nash(A, B);
  assert.equal(all.length, 1);
  all[0].p.forEach((x) => near(x, 1 / 3, 'p')); all[0].q.forEach((x) => near(x, 1 / 3, 'q'));
});

test('vector 7: p=100-Q, c=20 — monopoly, Cournot, Stackelberg, competitive, DWL, surplus', () => {
  const P = { a: 100, b: 1 };
  const [M, C, S, K] = compare(P, 20);
  near(M.Q, 40, 'monopoly Q'); near(M.p, 60, 'monopoly p'); near(M.profits[0], 1600, 'monopoly profit'); near(M.dwl, 800, 'monopoly DWL');
  near(C.Q, 160 / 3, 'Cournot Q'); near(C.p, 140 / 3, 'Cournot p'); near(C.profits[0], 6400 / 9, 'Cournot profit');
  near(S.Q, 60, 'Stackelberg Q'); near(S.p, 40, 'Stackelberg p'); near(S.profits[0], 800, 'leader'); near(S.profits[1], 400, 'follower'); near(S.ts, 3000, 'Stackelberg TS');
  near(K.Q, 80, 'competitive Q'); near(K.p, 20, 'competitive p'); near(K.ts, 3200, 'competitive TS');
  const st = stackelberg({ ...P, c1: 20, c2: 20 });
  near(st.q1, 40, 'leader q'); near(st.q2, 20, 'follower q');
});

test('ch05 unequal costs: a=100, b=1, c=(10,25) -> q=(35,20), p=45, profits 1225 and 400', () => {
  const r = cournot2({ a: 100, b: 1, c1: 10, c2: 25 });
  near(r.q1, 35, 'q1'); near(r.q2, 20, 'q2'); near(r.p, 45, 'p'); near(r.pi1, 1225, 'pi1'); near(r.pi2, 400, 'pi2');
});

test('edge: high-cost firm inactive — c2=60 gives q2=0, q1=45 and 0 is firm 2 best response', () => {
  const P = { a: 100, b: 1, c1: 10, c2: 60 };
  const r = cournot2(P);
  assert.equal(r.regime, 'firm2-out');
  near(r.q1, 45, 'q1'); assert.equal(r.q2, 0);
  assert.equal(br(P, 60, r.q1), 0);
});

test('ch05 Stackelberg a=100, b=1, c=10: (45, 22.5), p=32.5, profits 1012.5 and 506.25; Cournot (30,30)', () => {
  const P = { a: 100, b: 1, c1: 10, c2: 10 };
  const s = stackelberg(P);
  near(s.q1, 45, 'leader'); near(s.q2, 22.5, 'follower'); near(s.p, 32.5, 'p');
  near(s.pi1, 1012.5, 'pi1'); near(s.pi2, 506.25, 'pi2');
  const c = cournot2(P);
  near(c.q1, 30, 'cournot q1'); near(c.pi1, 900, 'cournot profit');
});

test('n-firm Cournot matches the formula sheet', () => {
  for (const n of [1, 2, 3, 7]) {
    const r = cournotN({ a: 100, b: 2 }, 20, n);
    near(r.q, 80 / (2 * (n + 1)), `q n=${n}`); near(r.p, (100 + n * 20) / (n + 1), `p n=${n}`);
    near(r.pi, 6400 / (2 * (n + 1) ** 2), `pi n=${n}`);
  }
});
