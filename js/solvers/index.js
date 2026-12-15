// Solver registry and the parameters of each original practice problem.
// The parameters restate PRACTICE_AND_SOLUTIONS numbers already covered by tests.
import { umpCobbDouglas, umpLinearLeontief } from './ump.js';
import { costMinCD, shutdown, monopsony } from './firms.js';
import { exchangeCD, marketStructures, monopolyLinear, cournotN, stackelberg } from './markets.js';
import { mixedNash2x2, pigou, publicGood, ceRp } from './others.js';
import { rng } from './util.js';

export const SOLVERS = { umpCobbDouglas, umpLinearLeontief, costMinCD, exchangeCD, monopsony, shutdown, marketStructures, mixedNash2x2, pigou, publicGood, ceRp, monopolyLinear, cournotN, stackelberg };

export const PROBLEM_SOLVER = {
  P01: { solver: 'umpCobbDouglas', params: { a: 1 / 3, b: 2 / 3, px: 2, py: 1, m: 120, cap: 10 } },
  P02: { solver: 'umpLinearLeontief', params: { a: 2, b: 1, px: 3, py: 2, m: 60 } },
  P03: { solver: 'costMinCD', params: { w: 36, r: 9, Kbar: 16 } },
  P04: { solver: 'exchangeCD', params: { alphaA: 0.5, alphaB: 0.5, eA: [100, 350], eB: [100, 50] } },
  P05: { solver: 'monopsony', params: { A: 30, P: 5, w0: 5, s: 0.5 } },
  P06: { solver: 'shutdown', params: { Fs: 100, Fa: 20, a: 10, b: 1, p: 18 } },
  P07: { solver: 'marketStructures', params: { a: 100, b: 1, c: 20 } },
  P08: { solver: 'mixedNash2x2', params: { A: [[2, 0], [0, 1]], B: [[1, 0], [0, 2]] } },
  P09: { solver: 'pigou', params: { A: 100, c: 20, d: 1 } },
  P10: { solver: 'publicGood', params: { beta: 2 } },
  P11: { solver: 'ceRp', params: { w1: 100, w2: 400, p2: 0.5 } },
};

export function solveProblem(id) {
  const m = PROBLEM_SOLVER[id];
  return m ? SOLVERS[m.solver].solve(m.params) : null;
}

/** A numeric variant: new parameters from the seed, a generated statement and its solution. */
export function variant(id, seed) {
  const m = PROBLEM_SOLVER[id];
  if (!m) return null;
  const S = SOLVERS[m.solver];
  const params = S.vary(rng(seed));
  return { id: `${id}~${seed}`, base: id, seed, params, statement: S.statement(params), ...S.solve(params) };
}
