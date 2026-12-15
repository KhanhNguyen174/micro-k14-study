// Step solvers against all 11 vectors in references/test-vectors.md, answer grading, and variants.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveProblem, variant, PROBLEM_SOLVER } from '../js/solvers/index.js';
import { parseNumber, grade } from '../js/numparse.js';

const near = (got, want, msg, tol = 1e-9) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);
const A = (id) => Object.fromEntries(solveProblem(id).answers.map((a) => [a.key, a.value]));

const VECTORS = {
  P01: { x: 20, y: 80, xc: 10, yc: 100, mrs: 5 },
  P02: { xs: 20, ys: 0, xc: 60 / 7, yc: 120 / 7 },
  P03: { lq: 1 / 2, kq: 2, cq: 36, fix: 144, q2: 9 / 4, mc: 9 / 2, qT: 8 },
  P04: { p2: 1 / 2, xA1: 137.5, xA2: 275, xB1: 62.5, xB2: 125 },
  P05: { L: 10, w: 10, LC: -5 + Math.sqrt(325), wC: 5 + (-5 + Math.sqrt(325)) / 2 },
  P06: { ps: 10 + 2 * Math.sqrt(20), qc: 4, gain: -4, q: 0 },
  P07: { QM: 40, pM: 60, piM: 1600, qC: 80 / 3, pC: 140 / 3, piC: 6400 / 9, q1S: 40, q2S: 20, pS: 40, QK: 80, dwl: 800, tsS: 3000 },
  P08: { pure: 2, p: 2 / 3, q: 1 / 3, ur: 2 / 3, uc: 2 / 3 },
  P09: { qP: 80, qE: 40, t: 40, WE: 1600, WP: 0 },
  P10: { HN: 2, hN: 1, HE: 4, hE: 2 },
  P11: { EW: 250, EU: 15, CE: 225, RP: 25 },
};

for (const [id, want] of Object.entries(VECTORS)) {
  test(`solver ${id} (${PROBLEM_SOLVER[id].solver}) matches the test vector`, () => {
    const got = A(id);
    for (const [k, v] of Object.entries(want)) near(got[k], v, `${id}.${k}`);
    const s = solveProblem(id);
    assert.ok(s.steps.length >= 3, 'has steps');
    for (const st of s.steps) assert.ok(!/NaN|undefined/.test(st.md), `${id} step text: ${st.md}`);
  });
}
test('rounded vector values: monopsony competitive ≈ 13.03 / 11.51, shutdown ≈ 18.944', () => {
  assert.equal(grade('13.03', A('P05').LC), 'correct');
  assert.equal(grade('11.51', A('P05').wC), 'correct');
  assert.equal(grade('18.944', A('P06').ps), 'correct');
});

test('answer parsing: fractions, decimals, sqrt, comma decimals, junk', () => {
  near(parseNumber('80/3').value, 80 / 3, '80/3');
  near(parseNumber('-5+sqrt(325)').value, -5 + Math.sqrt(325), 'sqrt');
  near(parseNumber('26,67').value, 26.67, 'comma');
  near(parseNumber('2^3*(1+1)').value, 16, 'power');
  near(parseNumber('√4').value, 2, 'radical sign');
  assert.equal(parseNumber('abc'), null); assert.equal(parseNumber('1/0'), null); assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('alert(1)'), null);
});

test('grading: 80/3 and 26.67 accepted; 26.6 close; 25 wrong', () => {
  assert.equal(grade('80/3', 80 / 3), 'correct');
  assert.equal(grade('26.67', 80 / 3), 'correct');
  assert.equal(grade('26.667', 80 / 3), 'correct');
  assert.equal(grade('26.6', 80 / 3), 'close');
  assert.equal(grade('26.66', 80 / 3), 'close', 'truncated, not rounded');
  assert.equal(grade('25', 80 / 3), 'wrong');
  assert.equal(grade('6400/9', 6400 / 9), 'correct');
  assert.equal(grade('711.11', 6400 / 9), 'correct');
  assert.equal(grade('x', 1), 'invalid');
});

test('variants: 200 seeds per problem give finite answers, interior solutions and never touch the original', () => {
  const before = JSON.stringify(PROBLEM_SOLVER);
  for (const id of Object.keys(PROBLEM_SOLVER)) {
    for (let seed = 1; seed <= 200; seed++) {
      const v = variant(id, seed);
      for (const a of v.answers) assert.ok(Number.isFinite(a.value), `${id}~${seed} ${a.key} = ${a.value}`);
      for (const st of v.steps) assert.ok(!/NaN|undefined|Infinity/.test(st.md), `${id}~${seed} step: ${st.md}`);
      assert.ok(!/NaN|undefined/.test(v.statement), `${id}~${seed} statement`);
      const a = Object.fromEntries(v.answers.map((x) => [x.key, x.value]));
      if (id === 'P01') assert.ok(a.xc < a.x && a.mrs !== v.params.px / v.params.py, 'cap binds in every variant');
      if (id === 'P04') { assert.ok(a.p2 > 0); near(a.xA1 + a.xB1, v.params.eA[0] + v.params.eB[0], 'clears good 1'); }
      if (id === 'P06') assert.ok(Math.abs(v.params.p - a.ps) > 0.2, 'price not at the knife edge');
      if (id === 'P08') assert.ok(a.p > 0 && a.p < 1 && a.q > 0 && a.q < 1, 'interior mixed equilibrium');
      if (id === 'P07') assert.ok(Object.values(a).every((x) => x >= 0), 'nonnegative outcomes');
      // W(q_P) may be negative when marginal damage is steep; quantities, tax and W(q_E) may not.
      if (id === 'P09') assert.ok(a.qP > a.qE && a.qE > 0 && a.t > 0 && a.WE > 0 && a.WE > a.WP, 'externality ordering');
    }
  }
  assert.equal(JSON.stringify(PROBLEM_SOLVER), before, 'originals unchanged');
  assert.deepEqual(variant('P01', 7).params, variant('P01', 7).params, 'same seed, same variant');
});
