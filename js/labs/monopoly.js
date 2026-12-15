// Market Power Lab (chapter 4): single-price monopoly (with a per-unit tax), two plants,
// two customer groups, and monopsony.
import { linear, twoPlants, groups, monopsony } from '../models/monopoly.js';
import { frame, f, slider, bind, notice, readout, polyline, line, point, sample, legend, niceMax, seg } from './kit.js';

const PRESETS = {
  cinema: { mode: 'single', a: 120, b: 2, c: 24, t: 0, why: 'Chương 4: rạp chiếu phim, p = 120 − 2Q, MC = 24' },
  p7: { mode: 'single', a: 100, b: 1, c: 20, t: 0, why: 'Bài 7: p = 100 − Q, c = 20' },
  plants: { mode: 'plants', a: 100, b: 1, k1: 1, k2: 2, why: 'Chương 4: hai nhà máy, C₁ = q₁², C₂ = 2q₂²' },
  groups: { mode: 'groups', c: 12, e1: 2, e2: 4, why: 'Chương 4: hai nhóm khách, |ε| = 2 và 4, c = 12' },
  mine: { mode: 'monopsony', A: 30, P: 5, w0: 5, s: 0.5, why: 'Bài 5 và chương 4: mỏ than, f = 30 ln L, w = 5 + L/2' },
};
const SPECS = [
  { k: 'a', label: 'Tung độ cầu a', min: 40, max: 200, step: 5, modes: ['single', 'plants'] },
  { k: 'b', label: 'Độ dốc cầu b', min: 0.5, max: 4, step: 0.5, modes: ['single', 'plants'] },
  { k: 'c', label: 'Chi phí biên c', min: 0, max: 60, step: 1, modes: ['single', 'groups'] },
  { k: 't', label: 'Thuế trên mỗi đơn vị t', min: 0, max: 40, step: 1, modes: ['single'] },
  { k: 'k1', label: 'Nhà máy 1: C₁ = k₁q₁²', min: 0.5, max: 4, step: 0.5, modes: ['plants'] },
  { k: 'k2', label: 'Nhà máy 2: C₂ = k₂q₂²', min: 0.5, max: 4, step: 0.5, modes: ['plants'] },
  { k: 'e1', label: 'Nhóm 1: |ε₁|', min: 1.2, max: 6, step: 0.1, modes: ['groups'] },
  { k: 'e2', label: 'Nhóm 2: |ε₂|', min: 1.2, max: 6, step: 0.1, modes: ['groups'] },
  { k: 'A', label: 'f(L) = A ln L, A', min: 10, max: 60, step: 1, modes: ['monopsony'] },
  { k: 'P', label: 'Giá sản phẩm P', min: 1, max: 10, step: 0.5, modes: ['monopsony'] },
  { k: 'w0', label: 'Cung lao động w = w₀ + sL: w₀', min: 0, max: 20, step: 1, modes: ['monopsony'] },
  { k: 's', label: 's', min: 0.1, max: 2, step: 0.1, modes: ['monopsony'] },
];
const NOTICE = {
  single: ['MR nằm dưới đường cầu: bán thêm một đơn vị phải hạ giá cho cả những người đang mua.', 'Tam giác cam là DWL: các giao dịch giữa Q_M và Q_E có giá trị lớn hơn MC nhưng không xảy ra.', 'Thêm thuế t = 12 (chương 4, “Try it”): giá tăng 6, người bán nhận ít hơn 6.'],
  plants: ['Hai nhà máy có cùng MC tại nghiệm; nếu không, dời sản lượng sang nhà máy rẻ hơn sẽ tăng lợi nhuận.', 'MR tính theo <b>tổng</b> sản lượng Q, không theo q của từng nhà máy (đính chính chương 4).'],
  groups: ['Nhóm nhạy giá hơn (|ε| lớn) chịu markup nhỏ hơn: (p − c)/p = 1/|ε|.', 'Kéo |ε| về gần 1: giá tăng rất nhanh. Với |ε| ≤ 1 không có nghiệm trong.'],
  monopsony: ['Tiền công trả (đường cung) khác chi tiêu biên (ME): thuê thêm một người phải tăng lương cho mọi người.', 'Bài 5: L = 10, w = 10, ME = 15. Câu “26 người” trên website không khớp phép tính (đính chính).'],
};

export function mountMonopolyLab(root, { idPrefix = 'mo' } = {}) {
  let S = { a: 120, b: 2, c: 24, t: 0, k1: 1, k2: 2, e1: 2, e2: 4, A: 30, P: 5, w0: 5, s: 0.5, ...PRESETS.cinema };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot mp" viewBox="0 0 560 420" role="img" aria-label="Đồ thị thị trường"><g></g></svg>
        <div class="lg"></div>
      </div>
      <div class="panel">
        ${seg('mode', [['single', 'Một giá'], ['plants', 'Hai nhà máy'], ['groups', 'Hai nhóm'], ['monopsony', 'Monopsony']])}
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">${Object.keys(PRESETS).map((k) => `<button type="button" class="btn small" data-preset="${k}">${{ cinema: 'Rạp phim', p7: 'Bài 7', plants: '2 nhà máy', groups: '2 nhóm', mine: 'Mỏ than' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <dl class="readout" aria-live="polite"></dl>
        <div class="nt"></div>
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function single() {
    const r = linear(S), QX = niceMax((S.a / S.b) * 1.02), F = frame({ H: 420, x: [0, QX], y: [0, niceMax(S.a * 1.02)], xLabel: 'Q', yLabel: 'p' });
    let g = F.svg;
    const m = S.c + S.t;
    if (r.QM > 0) {
      g += `<polygon class="area-blue" points="${F.sx(0)},${F.sy(S.a)} ${F.sx(0)},${F.sy(r.pM)} ${F.sx(r.QM)},${F.sy(r.pM)}"/>`;
      g += `<rect class="area-green" x="${F.sx(0)}" y="${F.sy(r.pM)}" width="${F.sx(r.QM) - F.sx(0)}" height="${F.sy(m) - F.sy(r.pM)}"/>`;
      if (S.t > 0) g += `<rect class="area-ink" x="${F.sx(0)}" y="${F.sy(m)}" width="${F.sx(r.QM) - F.sx(0)}" height="${F.sy(S.c) - F.sy(m)}"/>`;
      g += `<polygon class="area-orange" points="${F.sx(r.QM)},${F.sy(r.pM)} ${F.sx(r.QM)},${F.sy(S.c)} ${F.sx(r.QE)},${F.sy(S.c)}"/>`;
      // Direct labels so the regions are not identified by colour alone.
      const lab = (x, y, t) => `<text class="lbl" x="${F.sx(x)}" y="${F.sy(y)}" text-anchor="middle">${t}</text>`;
      g += lab(r.QM / 3, (S.a + 2 * r.pM) / 3, 'CS') + lab(r.QM / 2, (r.pM + m) / 2, 'π');
      if (r.QE - r.QM > 0) g += lab((2 * r.QM + r.QE) / 3, (r.pM + 2 * S.c) / 3, 'DWL');
    }
    g += line(0, S.a, S.a / S.b, 0, 'l-blue', F.sx, F.sy);
    g += line(0, S.a, S.a / (2 * S.b), 0, 'l-orange dash', F.sx, F.sy);
    g += line(0, S.c, QX, S.c, 'l-ink', F.sx, F.sy);
    if (S.t > 0) g += line(0, m, QX, m, 'l-ink dot', F.sx, F.sy);
    g += point(r.QM, r.pM, 'p-blue', 'M', `Độc quyền: Q = ${f(r.QM)}, p = ${f(r.pM)}`, F.sx, F.sy);
    g += point(r.QE, S.c, 'p-green', 'E', `Hiệu quả: Q = ${f(r.QE)}, p = ${f(S.c)}`, F.sx, F.sy, 8, -10);
    q('.lg').innerHTML = legend([['l-blue', 'Cầu'], ['l-orange', 'MR', true], ['l-ink', 'MC'], ['area-blue', 'CS'], ['area-green', 'Lợi nhuận'], ['area-orange', 'DWL'], ...(S.t > 0 ? [['area-ink', 'Thu thuế']] : [])]);
    return { g, rows: [
      ['Q_M (MR = MC + t)', f(r.QM, 3)], ['p_M', f(r.pM, 3)], ['Lợi nhuận', f(r.profit, 3)], ['CS', f(r.cs, 3)],
      ...(S.t > 0 ? [['Thu thuế', f(r.taxRev, 3)]] : []),
      ['Q hiệu quả (p = MC)', f(r.QE, 3)], ['DWL', f(r.dwl, 3), 'warn'],
      ['Co giãn tại M', f(r.elasticity, 3)], ['Lerner (p − MC)/p', f(r.lerner, 4)],
    ] };
  }

  function plants() {
    const r = twoPlants(S), QX = niceMax((S.a / S.b) * 0.8), F = frame({ H: 420, x: [0, QX], y: [0, niceMax(S.a * 1.02)], xLabel: 'Q', yLabel: '$' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += line(0, S.a, S.a / S.b, 0, 'l-blue', F.sx, F.sy);
    g += line(0, S.a, S.a / (2 * S.b), 0, 'l-orange dash', F.sx, F.sy);
    g += polyline(sample((Q) => r.jointMC(Q), 0, QX), 'l-ink', F.sx, F.sy);
    g += polyline(sample((x) => 2 * S.k1 * x, 0, QX), 'l-ic', F.sx, F.sy);
    g += polyline(sample((x) => 2 * S.k2 * x, 0, QX), 'l-ic dot', F.sx, F.sy);
    g += line(0, r.m, r.Q, r.m, 'grid', F.sx, F.sy);
    g += '</g>';
    g += point(r.Q, r.p, 'p-blue', `p = ${f(r.p)}`, `Q = ${f(r.Q)}, p = ${f(r.p)}`, F.sx, F.sy);
    g += point(r.q1, r.m, 'p-ink', 'q₁', `q₁ = ${f(r.q1)}`, F.sx, F.sy, 6, 16);
    g += point(r.q2, r.m, 'p-ink', 'q₂', `q₂ = ${f(r.q2)}`, F.sx, F.sy, -18, -8);
    g += point(r.Q, r.m, 'p-orange', 'MR = MC', `MR = MC chung = ${f(r.m)}`, F.sx, F.sy, 8, 16);
    q('.lg').innerHTML = legend([['l-blue', 'Cầu'], ['l-orange', 'MR', true], ['l-ink', 'MC chung (cộng ngang)'], ['l-ic', 'MC từng nhà máy']]);
    return { g, rows: [['q₁, q₂', `${f(r.q1, 3)}, ${f(r.q2, 3)}`], ['Q, p', `${f(r.Q, 3)}, ${f(r.p, 3)}`], ['MC chung = MR', f(r.m, 3)], ['Doanh thu, chi phí', `${f(r.revenue, 2)}, ${f(r.cost, 2)}`], ['Lợi nhuận', f(r.profit, 2)]] };
  }

  function grp() {
    const r = groups(S), PY = niceMax(Math.max(r.g1.p, r.g2.p, S.c) * 1.5);
    const QX = niceMax(Math.max(r.g1.Q, r.g2.Q) * 2.5);
    const F = frame({ H: 420, x: [0, QX], y: [0, PY], xLabel: 'Q', yLabel: 'p' });
    const curve = (e) => sample((p) => p, S.c * 0.6 || 0.5, PY, 200).map(([p]) => [100 * p ** -e, p]);
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += polyline(curve(S.e1), 'l-blue', F.sx, F.sy) + polyline(curve(S.e2), 'l-orange dash', F.sx, F.sy);
    g += line(0, S.c, QX, S.c, 'l-ink', F.sx, F.sy) + '</g>';
    g += point(r.g1.Q, r.g1.p, 'p-blue', `p₁ = ${f(r.g1.p)}`, `Nhóm 1: p = ${f(r.g1.p)}`, F.sx, F.sy);
    g += point(r.g2.Q, r.g2.p, 'p-orange', `p₂ = ${f(r.g2.p)}`, `Nhóm 2: p = ${f(r.g2.p)}`, F.sx, F.sy, 8, 16);
    q('.lg').innerHTML = legend([['l-blue', 'Cầu nhóm 1: Q = 100 p^−ε₁'], ['l-orange', 'Cầu nhóm 2: Q = 100 p^−ε₂', true], ['l-ink', 'MC = c']]);
    return { g, rows: [['p₁ = c·ε₁/(ε₁ − 1)', f(r.g1.p, 3)], ['p₂ = c·ε₂/(ε₂ − 1)', f(r.g2.p, 3)], ['Markup nhóm 1, 2', `${f(r.g1.lerner, 3)}, ${f(r.g2.lerner, 3)}`]] };
  }

  function mono() {
    const r = monopsony(S), LX = niceMax(r.LC * 2), WY = niceMax(Math.max(r.me, r.wC) * 2);
    const F = frame({ H: 420, x: [0, LX], y: [0, WY], xLabel: 'L', yLabel: 'w' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += polyline(sample((L) => r.mrp(L), LX / 400, LX), 'l-blue', F.sx, F.sy);
    g += polyline(sample((L) => S.w0 + S.s * L, 0, LX), 'l-orange', F.sx, F.sy);
    g += polyline(sample((L) => S.w0 + 2 * S.s * L, 0, LX), 'l-ink dash', F.sx, F.sy);
    g += line(r.L, r.w, r.L, r.me, 'grid', F.sx, F.sy) + '</g>';
    g += point(r.L, r.w, 'p-orange', `M (w = ${f(r.w)})`, `Monopsony: L = ${f(r.L)}, w = ${f(r.w)}`, F.sx, F.sy, 8, 16);
    g += point(r.L, r.me, 'p-ink', 'ME', `ME = ${f(r.me)}`, F.sx, F.sy);
    g += point(r.LC, r.wC, 'p-green', 'C', `Cạnh tranh: L = ${f(r.LC)}, w = ${f(r.wC)}`, F.sx, F.sy);
    q('.lg').innerHTML = legend([['l-blue', 'MRP = P·A/L'], ['l-orange', 'Cung lao động w(L)'], ['l-ink', 'Chi tiêu biên ME', true]]);
    return { g, rows: [['L monopsony', f(r.L, 3)], ['w trả', f(r.w, 3)], ['ME tại L', f(r.me, 3)], ['L cạnh tranh', f(r.LC, 3)], ['w cạnh tranh', f(r.wC, 3)]] };
  }

  function draw() {
    root.querySelectorAll('.ctl[data-k]').forEach((c) => (c.hidden = !SPECS.find((s) => s.k === c.dataset.k).modes.includes(S.mode)));
    const { g, rows } = { single, plants, groups: grp, monopsony: mono }[S.mode]();
    q('.mp g').innerHTML = g;
    q('.readout').innerHTML = readout(rows);
    q('.nt').innerHTML = notice(NOTICE[S.mode]);
    q('.why').textContent = S.why || '';
  }

  const sync = bind(root, S, SPECS, () => { S.why = ''; draw(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    Object.assign(S, PRESETS[b.dataset.preset]);
    sync(); draw();
  });
  sync(); draw();
}
