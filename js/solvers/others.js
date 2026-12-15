// Mixed Nash 2x2 (Practice 8), Pigouvian tax (Practice 9), public good (Practice 10),
// certainty equivalent and risk premium (Practice 11).
import { n, step, ans } from './util.js';
import { mixed2x2 as mix, pureNash } from '../models/games.js';
import { pigou as pg } from '../models/externality.js';
import { evaluate } from '../models/risk.js';

export const mixedNash2x2 = {
  id: 'mixedNash2x2',
  solve({ A, B, rows = ['O', 'F'], cols = ['O', 'F'] }) {
    const m = mix(A, B), pure = pureNash(A, B);
    return {
      steps: [
        step('Nash thuần', pure.length ? `Gạch chân best response: ${pure.map((e) => `$(${rows[e.i]},${cols[e.j]})$`).join(', ')}.` : 'Không có ô nào là best response của cả hai.'),
        step('Hàng bàng quan (xác định q của cột)', `$${n(A[0][0])}q+${n(A[0][1])}(1-q)=${n(A[1][0])}q+${n(A[1][1])}(1-q)$ cho $q=${n(m.y)}$.`),
        step('Cột bàng quan (xác định p của hàng)', `$${n(B[0][0])}p+${n(B[1][0])}(1-p)=${n(B[0][1])}p+${n(B[1][1])}(1-p)$ cho $p=${n(m.x)}$.`),
        step('Payoff kỳ vọng', `Hàng: $${n(m.rowPayoff)}$, cột: $${n(m.colPayoff)}$. Xác suất của mỗi người đến từ điều kiện bàng quan của **người kia**.`),
      ],
      answers: [ans('pure', 'Số Nash thuần', pure.length), ans('p', `p = P(hàng chọn ${rows[0]})`, m.x), ans('q', `q = P(cột chọn ${cols[0]})`, m.y), ans('ur', 'Payoff kỳ vọng của hàng', m.rowPayoff), ans('uc', 'Payoff kỳ vọng của cột', m.colPayoff)],
    };
  },
  vary(R) {
    const a1 = R.int(1, 5), a2 = R.int(1, 5), b1 = R.int(1, 5), b2 = R.int(1, 5);
    return { A: [[a1, 0], [0, a2]], B: [[b1, 0], [0, b2]], rows: ['O', 'F'], cols: ['O', 'F'] };
  },
  statement: ({ A, B }) => `Players A and B choose Opera (O) or Football (F). Payoffs are:\n\n| A \\ B | O | F |\n|---|---|---|\n| O | (${A[0][0]},${B[0][0]}) | (${A[0][1]},${B[0][1]}) |\n| F | (${A[1][0]},${B[1][0]}) | (${A[1][1]},${B[1][1]}) |\n\nFind all pure equilibria and the interior mixed equilibrium.`,
};

export const pigou = {
  id: 'pigou',
  solve({ A, c, d }) {
    const r = pg({ A: A - c, b: 1, d });
    return {
      steps: [
        step('Lựa chọn tư nhân', `$${n(A)}-q=${n(c)}$ cho $q_P=${n(r.qP)}$.`),
        step('Lựa chọn hiệu quả', `$${n(A)}-q=${n(c)}+${d === 1 ? '' : n(d)}q$ cho $q_E=${n(r.qE)}$.`),
        step('Thuế Pigou', `$t=D'(q_E)=${n(r.tStar)}$: thuế bằng thiệt hại **biên** tại $q_E$, không phải tổng hay trung bình.`),
        step('Thặng dư xã hội', `$W(q)=${n(A - c)}q-${n((1 + d) / 2)}q^2$: $W(q_E)=${n(r.W(r.qE))}$, $W(q_P)=${n(r.W(r.qP))}$.`),
      ],
      answers: [ans('qP', 'q tư nhân', r.qP), ans('qE', 'q hiệu quả', r.qE), ans('t', 'Thuế Pigou', r.tStar), ans('WE', 'W(q_E)', r.W(r.qE)), ans('WP', 'W(q_P)', r.W(r.qP))],
    };
  },
  vary(R) { const d = R.pick([0.5, 1, 2, 3]); const c = 5 * R.int(0, 8); return { A: c + 10 * R.int(3, 15), c, d }; },
  statement: ({ A, c, d }) => `Private benefit is $B(q)=${A}q-q^2/2$, private cost is $C(q)=${c}q$, external damage is $D(q)=${d === 1 ? '' : n(d)}q^2/2$. Find the private and efficient quantities and the Pigouvian tax.`,
};

export const publicGood = {
  id: 'publicGood',
  solve({ beta }) {
    return {
      steps: [
        step('Best response', `Nghiệm trong: $-1+${n(beta)}/(h_i+h_j)=0$, nên $BR_i(h_j)=\\max\\{0,${n(beta)}-h_j\\}$.`),
        step('Nash', `Mọi cặp khả thi có $h_1+h_2=${n(beta)}$ đều là Nash; đối xứng: $(${n(beta / 2)},${n(beta / 2)})$.`),
        step('Planner', `Tối đa hoá $20-H+${n(2 * beta)}\\ln H$: $H_E=${n(2 * beta)}$, đối xứng $(${n(beta)},${n(beta)})$.`),
      ],
      answers: [ans('HN', 'Tổng Nash', beta), ans('hN', 'Mỗi người (Nash đối xứng)', beta / 2), ans('HE', 'Tổng hiệu quả', 2 * beta), ans('hE', 'Mỗi người (hiệu quả đối xứng)', beta)],
    };
  },
  vary: (R) => ({ beta: R.int(1, 5) }),
  statement: ({ beta }) => `Two roommates have $u_i=10-h_i+${beta === 1 ? '' : beta}\\ln(h_i+h_j)$, with $0\\leq h_i\\leq10$. Find the Nash equilibria and the efficient total.`,
};

export const ceRp = {
  id: 'ceRp',
  solve({ w1, w2, p2 }) {
    const r = evaluate({ kind: 'sqrt' }, [{ w: w1, p: 1 - p2 }, { w: w2, p: p2 }]);
    return {
      steps: [
        step('Giá trị kỳ vọng', `$E[W]=${n(1 - p2)}\\cdot${n(w1)}+${n(p2)}\\cdot${n(w2)}=${n(r.EW)}$.`),
        step('Lợi ích kỳ vọng', `$EU=${n(1 - p2)}\\sqrt{${n(w1)}}+${n(p2)}\\sqrt{${n(w2)}}=${n(r.EU)}$.`),
        step('Đương lượng chắc chắn', `$\\sqrt{CE}=EU$ nên $CE=${n(r.EU)}^2=${n(r.CE)}$.`),
        step('Phần bù rủi ro', `$RP=E[W]-CE=${n(r.RP)}$, đo bằng tiền chứ không bằng đơn vị lợi ích.`),
      ],
      answers: [ans('EW', 'E[W]', r.EW), ans('EU', 'EU', r.EU), ans('CE', 'CE', r.CE), ans('RP', 'RP', r.RP)],
    };
  },
  vary(R) {
    const k1 = R.int(2, 12), k2 = k1 + R.int(2, 10);
    return { w1: k1 * k1, w2: k2 * k2, p2: R.pick([1 / 4, 1 / 2, 3 / 4]) };
  },
  statement: ({ w1, w2, p2 }) => `An individual has $u(w)=\\sqrt w$. A lottery pays ${w1} with probability $${n(1 - p2)}$ or ${w2} with probability $${n(p2)}$. Find expected wealth, expected utility, the certainty equivalent and the risk premium.`,
};
