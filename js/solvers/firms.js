// Firm problems: cost minimization with sqrt(LK) (Practice 3), shutdown (Practice 6),
// monopsony (Practice 5).
import { n, step, ans } from './util.js';
import { decide, threshold } from '../models/shutdown.js';
import { monopsony as mono } from '../models/monopoly.js';

export const costMinCD = {
  id: 'costMinCD',
  solve({ w, r, Kbar }) {
    const sr = Math.sqrt(r / w), sw = Math.sqrt(w / r), unit = 2 * Math.sqrt(w * r), qT = Kbar * sr;
    return {
      steps: [
        step('Điều kiện tiếp xúc', `$MP_L/MP_K=K/L=w/r=${n(w / r)}$, nên $K=${n(w / r)}L$.`),
        step('Thay vào mục tiêu sản lượng', `$q=\\sqrt{LK}=${n(sw)}L$ cho $L=${n(sr)}q$, $K=${n(sw)}q$.`),
        step('Chi phí dài hạn', `$C_{LR}=wL+rK=${n(unit)}q$.`),
        step('Ngắn hạn với K cố định', `$K=${n(Kbar)}$: $q=\\sqrt{${n(Kbar)}L}$ nên $L=q^2/${n(Kbar)}$. $C_{SR}=${n(r * Kbar)}+${n(w / Kbar)}q^2$, $MC_{SR}=${n((2 * w) / Kbar)}q$.`),
        step('So sánh', `$C_{SR}-C_{LR}=${n(w / Kbar)}(q-${n(qT)})^2\\geq0$, bằng 0 tại $q=${n(qT)}$, nơi $K=${n(Kbar)}$ là tối ưu dài hạn.`),
      ],
      answers: [ans('lq', 'L/q dài hạn', sr), ans('kq', 'K/q dài hạn', sw), ans('cq', 'C_LR/q', unit), ans('fix', 'Chi phí cố định ngắn hạn', r * Kbar), ans('q2', 'Hệ số của q² trong C_SR', w / Kbar), ans('mc', 'Hệ số của q trong MC_SR', (2 * w) / Kbar), ans('qT', 'q tại đó C_SR = C_LR', qT)],
    };
  },
  vary(R) {
    const t = R.int(1, 4), k = R.int(1, 6), j = R.int(1, 6);
    return { w: t * k * k, r: t * j * j, Kbar: j === k ? k * R.int(2, 6) : k * R.int(2, 6) };
  },
  statement: ({ w, r, Kbar }) => `Technology is $q=\\sqrt{LK}$; input prices are $w=${w},\\ r=${r}$.\n\n1. Find long-run conditional input demands and cost.\n2. If capital is fixed at $K=${Kbar}$, find short-run total and marginal cost, including a fixed capital rental of ${r * Kbar}.`,
};

export const shutdown = {
  id: 'shutdown',
  solve(P) {
    const { Fs, Fa, a, b, p } = P;
    const d = decide(P, p), ps = threshold(P);
    return {
      steps: [
        step('Ứng viên khi mở cửa', `$p=MC=${n(a)}+${n(2 * b)}q$ nên $q=(p-${n(a)})/${n(2 * b)}$.`),
        step('Lợi nhuận tăng thêm so với đóng cửa', `Chi phí chìm ${n(Fs)} trả trong cả hai trường hợp nên bỏ ra. Phần tăng thêm: $\\frac{(p-${n(a)})^2}{${n(4 * b)}}-${n(Fa)}$.`),
        step('Ngưỡng đóng cửa', `Bằng 0 khi $p^*=${n(a)}+2\\sqrt{${n(b)}\\cdot${n(Fa)}}\\approx${n(ps)}$.`),
        step(`Tại p = ${n(p)}`, `Ứng viên $q=${n(d.qStar)}$, phần tăng thêm $=${n(d.gain)}$: ${d.regime === 'operate' ? 'mở cửa.' : d.regime === 'shutdown' ? 'đóng cửa, cung bằng 0.' : 'bàng quan giữa mở và đóng.'}`),
      ],
      answers: [ans('ps', 'Ngưỡng p*', ps), ans('qc', `q ứng viên tại p = ${n(p)}`, d.qStar), ans('gain', 'Lợi nhuận tăng thêm so với đóng', d.gain), ans('q', 'Sản lượng chọn', d.q)],
    };
  },
  vary(R) {
    for (;;) {
      const b = R.pick([0.5, 1, 2]), a = R.int(5, 20), Fa = R.int(5, 40), Fs = 10 * R.int(5, 20);
      const ps = a + 2 * Math.sqrt(b * Fa);
      const p = Math.round(ps + (R.next() < 0.5 ? -1 : 1) * R.int(1, 4));
      if (p > a && Math.abs(p - ps) > 0.2) return { Fs, Fa, a, b, p };
    }
  },
  statement: ({ Fs, Fa, a, b, p }) => `An operating firm's cost is $C(q)=${Fs}+${Fa}+${a}q+${b === 1 ? '' : n(b)}q^2$. The first ${Fs} is sunk; the ${Fa} is avoidable by shutting down.\n\n1. Derive positive-output supply and the shutdown price.\n2. What happens at $p=${p}$?`,
};

export const monopsony = {
  id: 'monopsony',
  solve(P) {
    const { A, P: price, w0, s } = P, r = mono(P);
    return {
      steps: [
        step('Lợi nhuận theo L', `$\\pi(L)=${n(price * A)}\\ln L-(${n(w0)}+${n(s)}L)L$.`),
        step('Điều kiện bậc nhất', `$MRP=${n(price * A)}/L$ bằng chi tiêu biên $ME=${n(w0)}+${n(2 * s)}L$, nghiệm dương $L_M=${n(r.L)}$, $w_M=${n(r.w)}$.`),
        step('Chuẩn cạnh tranh', `$MRP=w(L)$: $${n(price * A)}/L=${n(w0)}+${n(s)}L$ cho $L_C\\approx${n(r.LC)}$, $w_C\\approx${n(r.wC)}$.`),
      ],
      answers: [ans('L', 'L monopsony', r.L), ans('w', 'w monopsony', r.w), ans('LC', 'L cạnh tranh', r.LC), ans('wC', 'w cạnh tranh', r.wC)],
    };
  },
  vary(R) {
    const L = R.int(5, 20), s = R.pick([0.5, 1]), w0 = R.int(2, 10), price = R.int(2, 6);
    return { A: (L * (w0 + 2 * s * L)) / price, P: price, w0, s };
  },
  statement: ({ A, P, w0, s }) => `$f(L)=${n(A)}\\ln L$, output price $p=${P}$, input supply $w(L)=${w0}+${n(s)}L$. Find monopsony employment and wage, then the competitive benchmark.`,
};
