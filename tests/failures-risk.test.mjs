// Externality (vector 9, learning/06), risk (vector 11, learning/07), KKT (learning/00 §8.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pigou, policy, permits } from '../js/models/externality.js';
import { evaluate, insurance } from '../js/models/risk.js';
import { solve } from '../js/models/kkt.js';

const near = (got, want, msg, tol = 1e-9) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${msg}: got ${got}, want ${want}`);

test('vector 9: B=100q-q^2/2, C=20q, D=q^2/2 -> qP=80, qE=40, t=40, W(40)=1600, W(80)=0', () => {
  const r = pigou({ A: 80, b: 1, d: 1 });
  near(r.qP, 80, 'qP'); near(r.qE, 40, 'qE'); near(r.tStar, 40, 't'); near(r.W(40), 1600, 'W(40)'); near(r.W(80), 0, 'W(80)');
  near(policy({ A: 80, b: 1, d: 1 }, { t: 40 }).q, 40, 'tax implements qE');
});

test('ch06: pi=40q-q^2/2, D=q^2/2 -> qP=40, qE=20, t=20, loss 400; quota 20 has shadow price 20', () => {
  const r = pigou({ A: 40, b: 1, d: 1 });
  near(r.qP, 40, 'qP'); near(r.qE, 20, 'qE'); near(r.tStar, 20, 't'); near(r.dwlPrivate, 400, 'loss');
  const tax = policy({ A: 40, b: 1, d: 1 }, { t: 20 });
  near(tax.q, 20, 'q under tax'); near(tax.taxRev, 400, 'tax revenue'); near(tax.damage, 200, 'damage');
  const quota = policy({ A: 40, b: 1, d: 1 }, { quota: 20 });
  near(quota.q, 20, 'q under quota'); near(quota.shadow, 20, 'quota shadow price');
});

test('ch06 permits: MB1=30-e, MB2=20-2e, cap 20 -> p=40/3, e=(50/3, 10/3)', () => {
  const r = permits([{ A: 30, B: 1 }, { A: 20, B: 2 }], 20);
  near(r.p, 40 / 3, 'price'); near(r.e[0], 50 / 3, 'e1'); near(r.e[1], 10 / 3, 'e2');
  const tight = permits([{ A: 30, B: 1 }, { A: 20, B: 2 }], 5);
  near(tight.e[1], 0, 'firm 2 sells all at a tight cap'); near(tight.e[0], 5, 'firm 1 uses the cap'); near(tight.p, 25, 'price');
});

test('vector 11: sqrt utility, 100 or 400 with 1/2 -> EW 250, EU 15, CE 225, RP 25', () => {
  const r = evaluate({ kind: 'sqrt' }, [{ w: 100, p: 0.5 }, { w: 400, p: 0.5 }]);
  near(r.EW, 250, 'EW'); near(r.EU, 15, 'EU'); near(r.CE, 225, 'CE'); near(r.RP, 25, 'RP');
});

test('ch07: sqrt, wealth 100, loss 64 w.p. 1/4 -> EW 84, EU 9, CE 81, RP 3, max premium 19; A=1/(2w)', () => {
  const r = evaluate({ kind: 'sqrt' }, [{ w: 100, p: 0.75 }, { w: 36, p: 0.25 }]);
  near(r.EW, 84, 'EW'); near(r.EU, 9, 'EU'); near(r.CE, 81, 'CE'); near(r.RP, 3, 'RP');
  near(insurance({ kind: 'sqrt' }, { w: 100, D: 64, s: 0.25, k: 0.25 }).maxFullPremium, 19, 'max full premium');
  near(r.A, 1 / 168, 'A at EW'); near(r.R, 0.5, 'R');
  const log = evaluate({ kind: 'ln' }, [{ w: 50, p: 0.5 }, { w: 200, p: 0.5 }]);
  near(log.CE, 100, 'ln CE'); near(log.RP, 25, 'ln RP');
});

test('ch07 insurance demand (ln): k=1/3 -> x=34.5, wealth 88.5 / 59; k=1/4 -> full cover; k=1/2 -> none; cutoff 25/52', () => {
  const base = { w: 100, D: 64, s: 0.25 };
  const a = insurance({ kind: 'ln' }, { ...base, k: 1 / 3 });
  near(a.x, 34.5, 'x', 1e-9); near(a.wg, 88.5, 'good state', 1e-9); near(a.wb, 59, 'bad state', 1e-9); near(a.premium, 11.5, 'premium', 1e-9);
  near(insurance({ kind: 'ln' }, { ...base, k: 0.25 }).x, 64, 'fair price: full cover', 1e-9);
  assert.equal(insurance({ kind: 'ln' }, { ...base, k: 0.5 }).x, 0);
  assert.ok(insurance({ kind: 'ln' }, { ...base, k: 25 / 52 - 1e-6 }).x > 0);
  assert.equal(insurance({ kind: 'ln' }, { ...base, k: 25 / 52 + 1e-6 }).x, 0);
});

test('ch00 §8.2 KKT: p=1, m=2 -> (2,0), λ=4/3, β=1/3 (only x)', () => {
  const r = solve({ a: 4, p: 1, m: 2 });
  assert.equal(r.regime, 'only-x'); near(r.x, 2, 'x'); near(r.y, 0, 'y'); near(r.lam, 4 / 3, 'λ'); near(r.beta, 1 / 3, 'β'); near(r.x0, 3, 'infeasible tangency');
});

test('ch00 §8.3 practice: p=5, m=6 -> (0,6), (λ,α,β)=(1,1,0); interior and switch cases', () => {
  const r = solve({ a: 4, p: 5, m: 6 });
  assert.equal(r.regime, 'only-y'); near(r.y, 6, 'y'); near(r.lam, 1, 'λ'); near(r.alpha, 1, 'α'); near(r.beta, 0, 'β');
  const both = solve({ a: 4, p: 2, m: 4 });
  assert.equal(both.regime, 'both'); near(both.x, 1, 'x'); near(both.y, 2, 'y = m - 4 + p');
  const sw = solve({ a: 4, p: 1, m: 3 });
  near(sw.x, 3, 'switch x'); near(sw.lam, 1, 'switch λ'); near(sw.beta, 0, 'switch β: binding with zero multiplier');
});

test('KKT cap: binding cap has μ = u_x - p > 0 and λ = 1', () => {
  const r = solve({ a: 4, p: 1, m: 10, c: 1 });
  assert.equal(r.regime, 'cap'); near(r.x, 1, 'x'); near(r.mu, 1, 'μ = 4/2 - 1'); near(r.lam, 1, 'λ');
});

test('vector 10: public good u=10-h_i+2 ln(h_i+h_j) -> BR=max{0,2-h_j}; Nash total 2, symmetric (1,1); planner H=4, (2,2)', async () => {
  const { publicGood } = await import('../js/models/externality.js');
  const r = publicGood({ beta: 2 });
  near(r.br(0.5), 1.5, 'BR(0.5)'); near(r.br(3), 0, 'BR(3) cut at 0');
  near(r.HN, 2, 'Nash total'); near(r.symN, 1, 'symmetric Nash'); near(r.HE, 4, 'planner total'); near(r.symE, 2, 'symmetric efficient');
  // (0.5, 1.5) is also Nash: each is a best response to the other
  near(r.br(1.5), 0.5, 'h1 = BR(h2)'); near(r.br(0.5), 1.5, 'h2 = BR(h1)');
  assert.ok(r.U(2, 2) > r.U(1, 1), 'efficient symmetric allocation beats symmetric Nash');
});
