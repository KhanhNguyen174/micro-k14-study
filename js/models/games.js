// Finite two-player games in normal form, pure functions.
// A[i][j] = row payoff, B[i][j] = column payoff, i = row action, j = column action.
// Nash equilibria by support enumeration (equal-size supports): exact for nondegenerate
// games up to the small sizes used here (2x2, 3x3).

const EPS = 1e-9;

/** Solve M x = v by Gaussian elimination with partial pivoting. null if singular. */
export function solve(M, v) {
  const n = M.length;
  const a = M.map((r, i) => [...r, v[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-12) return null;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = a[r][c] / a[c][c];
      for (let j = c; j <= n; j++) a[r][j] -= k * a[c][j];
    }
  }
  return a.map((r, i) => r[n] / r[i]);
}

function subsets(n, k) {
  const out = [];
  const rec = (start, acc) => {
    if (acc.length === k) return out.push([...acc]);
    for (let i = start; i < n; i++) rec(i + 1, [...acc, i]);
  };
  rec(0, []);
  return out;
}

/** Best responses: rowBR[j] = rows maximizing A[.][j]; colBR[i] = columns maximizing B[i][.]. */
export function bestResponses(A, B) {
  const m = A.length, n = A[0].length;
  const rowBR = [], colBR = [];
  for (let j = 0; j < n; j++) {
    const best = Math.max(...A.map((r) => r[j]));
    rowBR.push(A.map((r, i) => i).filter((i) => Math.abs(A[i][j] - best) < EPS));
  }
  for (let i = 0; i < m; i++) {
    const best = Math.max(...B[i]);
    colBR.push(B[i].map((_, j) => j).filter((j) => Math.abs(B[i][j] - best) < EPS));
  }
  return { rowBR, colBR };
}

export function pureNash(A, B) {
  const { rowBR, colBR } = bestResponses(A, B);
  const out = [];
  for (let i = 0; i < A.length; i++) for (let j = 0; j < A[0].length; j++) {
    if (rowBR[j].includes(i) && colBR[i].includes(j)) out.push({ i, j, payoff: [A[i][j], B[i][j]] });
  }
  return out;
}

/** A game is degenerate here if some action has tied best responses (then enumeration may miss sets). */
export function isDegenerate(A, B) {
  const { rowBR, colBR } = bestResponses(A, B);
  return rowBR.some((s) => s.length > 1) || colBR.some((s) => s.length > 1);
}

/** All Nash equilibria found by equal-size support enumeration. p over rows, q over columns. */
export function nash(A, B) {
  const m = A.length, n = A[0].length;
  const found = [];
  for (let k = 1; k <= Math.min(m, n); k++) {
    for (const I of subsets(m, k)) for (const J of subsets(n, k)) {
      // Column mix q on J makes row indifferent across I: sum_j A[i][j] q_j - v = 0, sum q = 1.
      const Mq = I.map((i) => [...J.map((j) => A[i][j]), -1]);
      Mq.push([...J.map(() => 1), 0]);
      const sq = solve(Mq, [...I.map(() => 0), 1]);
      // Row mix p on I makes column indifferent across J.
      const Mp = J.map((j) => [...I.map((i) => B[i][j]), -1]);
      Mp.push([...I.map(() => 1), 0]);
      const sp = solve(Mp, [...J.map(() => 0), 1]);
      if (!sq || !sp) continue;
      const q = Array(n).fill(0), p = Array(m).fill(0);
      J.forEach((j, t) => (q[j] = sq[t]));
      I.forEach((i, t) => (p[i] = sp[t]));
      if (q.some((x) => x < -EPS) || p.some((x) => x < -EPS)) continue;
      const v = sq[k], w = sp[k];
      const rowPay = A.map((r) => r.reduce((s, a, j) => s + a * q[j], 0));
      const colPay = B[0].map((_, j) => B.reduce((s, r, i) => s + r[j] * p[i], 0));
      if (rowPay.some((x) => x > v + EPS) || colPay.some((x) => x > w + EPS)) continue;
      const pc = p.map((x) => (Math.abs(x) < EPS ? 0 : x)), qc = q.map((x) => (Math.abs(x) < EPS ? 0 : x));
      if (found.some((e) => e.p.every((x, i) => Math.abs(x - pc[i]) < 1e-7) && e.q.every((x, j) => Math.abs(x - qc[j]) < 1e-7))) continue;
      found.push({ p: pc, q: qc, payoff: [v, w], pure: k === 1 });
    }
  }
  return found;
}

/** 2x2 interior mixed candidate with the indifference algebra (for step-by-step display). */
export function mixed2x2(A, B) {
  // Row indifferent: A00 y + A01 (1-y) = A10 y + A11 (1-y)  (y = P(col plays action 0))
  const dy = A[0][0] - A[0][1] - A[1][0] + A[1][1];
  const dx = B[0][0] - B[1][0] - B[0][1] + B[1][1];
  const y = dy === 0 ? null : (A[1][1] - A[0][1]) / dy;
  const x = dx === 0 ? null : (B[1][1] - B[1][0]) / dx;
  const interior = x != null && y != null && x > EPS && x < 1 - EPS && y > EPS && y < 1 - EPS;
  return {
    x, y, interior,
    rowPayoff: y == null ? null : A[0][0] * y + A[0][1] * (1 - y),
    colPayoff: x == null ? null : B[0][0] * x + B[1][0] * (1 - x),
  };
}
