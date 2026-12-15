// Exchange (Practice 4) and market structures (Practice 7): monopolyLinear, cournotN, stackelberg.
import { n, step, ans } from './util.js';
import { equilibrium } from '../models/exchange.js';
import { compare, cournotN as cN, stackelberg as stk, monopoly as mon } from '../models/cournot.js';

export const exchangeCD = {
  id: 'exchangeCD',
  solve({ alphaA, alphaB, eA, eB }) {
    const r = equilibrium({ alphaA, alphaB, eA, eB });
    return {
      steps: [
        step('Chuẩn hoá giá', `Đặt $p_1=1$, $p_2=t$. Tài sản $m_A=${n(eA[0])}+${n(eA[1])}t$, $m_B=${n(eB[0])}+${n(eB[1])}t$.`),
        step('Cầu Cobb–Douglas', `Mỗi người chi tỷ phần $\\alpha_i$ cho hàng 1: $x_1^i=\\alpha_i m_i$, $x_2^i=(1-\\alpha_i)m_i/t$ với $\\alpha_A=${n(alphaA)}$, $\\alpha_B=${n(alphaB)}$.`),
        step('Thị trường hàng 1 thông', `$${n(alphaA)}(${n(eA[0])}+${n(eA[1])}t)+${n(alphaB)}(${n(eB[0])}+${n(eB[1])}t)=${n(r.X)}$ cho $t=${n(r.p2)}$.`),
        step('Phân bổ', `$m_A=${n(r.A.m)}$, $m_B=${n(r.B.m)}$; $x^A=(${n(r.A.x)},${n(r.A.y)})$, $x^B=(${n(r.B.x)},${n(r.B.y)})$. Tổng bằng $(${n(r.X)},${n(r.Y)})$.`),
      ],
      answers: [ans('p2', 'p₂ (với p₁ = 1)', r.p2), ans('xA1', 'A: hàng 1', r.A.x), ans('xA2', 'A: hàng 2', r.A.y), ans('xB1', 'B: hàng 1', r.B.x), ans('xB2', 'B: hàng 2', r.B.y)],
    };
  },
  vary(R) {
    const alphaA = R.pick([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]), alphaB = R.pick([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]);
    return { alphaA, alphaB, eA: [10 * R.int(1, 20), 10 * R.int(1, 40)], eB: [10 * R.int(1, 20), 10 * R.int(1, 20)] };
  },
  statement: ({ alphaA, alphaB, eA, eB }) => `Consumer A has $u_A=x_1^{${n(alphaA)}}x_2^{${n(1 - alphaA)}}$ and B has $u_B=x_1^{${n(alphaB)}}x_2^{${n(1 - alphaB)}}$. Endowments are $e^A=(${eA[0]},${eA[1]})$, $e^B=(${eB[0]},${eB[1]})$. Find relative prices and allocations.`,
};

export const monopolyLinear = { id: 'monopolyLinear', solve: ({ a, b, c }) => mon({ a, b }, c) };
export const cournotN = { id: 'cournotN', solve: ({ a, b, c, n: k }) => cN({ a, b }, c, k) };
export const stackelberg = { id: 'stackelberg', solve: ({ a, b, c }) => stk({ a, b, c1: c, c2: c }) };

export const marketStructures = {
  id: 'marketStructures',
  solve({ a, b, c }) {
    const [M, C, S, K] = compare({ a, b }, c);
    const bq = (v) => (b === 1 ? '' : n(b)) + v;
    return {
      steps: [
        step('Độc quyền', `$MR=${n(a)}-${n(2 * b)}Q=${n(c)}$: $Q=${n(M.Q)}$, $p=${n(M.p)}$, $\\pi=${n(M.profits[0])}$.`),
        step('Cournot hai hãng', `Best response $q_i=\\frac{${n(a - c)}-${bq('q_j')}}{${n(2 * b)}}$; đối xứng: $q_i=${n(C.Q / 2)}$, $p=${n(C.p)}$, $\\pi_i=${n(C.profits[0])}$.`),
        step('Stackelberg', `Thay $q_2(q_1)$ vào lợi nhuận hãng 1 **trước** khi lấy đạo hàm: $q_1=${n((a - c) / (2 * b))}$, $q_2=${n((a - c) / (4 * b))}$, $p=${n(S.p)}$, $\\pi=(${n(S.profits[0])},${n(S.profits[1])})$.`),
        step('Cạnh tranh và DWL', `$p=MC$: $Q=${n(K.Q)}$. Tổng thặng dư cạnh tranh $${n(K.ts)}$, độc quyền $${n(M.ts)}$, DWL $=${n(M.dwl)}$; Stackelberg $${n(S.ts)}$.`),
      ],
      answers: [
        ans('QM', 'Q độc quyền', M.Q), ans('pM', 'p độc quyền', M.p), ans('piM', 'π độc quyền', M.profits[0]),
        ans('qC', 'q mỗi hãng Cournot', C.Q / 2), ans('pC', 'p Cournot', C.p), ans('piC', 'π mỗi hãng Cournot', C.profits[0]),
        ans('q1S', 'q₁ Stackelberg', (a - c) / (2 * b)), ans('q2S', 'q₂ Stackelberg', (a - c) / (4 * b)), ans('pS', 'p Stackelberg', S.p),
        ans('QK', 'Q cạnh tranh', K.Q), ans('dwl', 'DWL độc quyền', M.dwl), ans('tsS', 'Tổng thặng dư Stackelberg', S.ts),
      ],
    };
  },
  vary(R) { const b = R.pick([0.5, 1, 2]); const c = R.int(1, 8) * 5; return { a: c + 12 * R.int(2, 10), b, c }; },
  statement: ({ a, b, c }) => `Inverse demand is $p=${a}-${b === 1 ? '' : n(b)}Q$ and every firm has constant marginal cost ${c}, with no fixed costs. Find monopoly, two-firm Cournot, Stackelberg and competitive outcomes.`,
};
