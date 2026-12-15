// Edgeworth Box Lab (chapter 3): drag the endowment; equilibrium price, allocation, contract curve.
import { equilibrium, contractY, icY, utility } from '../models/exchange.js';
import { frame, f, frac, slider, bind, notice, readout, polyline, point, sample, legend } from './kit.js';

const PRESETS = {
  sym: { alphaA: 1 / 2, alphaB: 1 / 2, X: 10, Y: 10, e1: 8, e2: 2, why: 'Chương 3: √(xy) cho cả hai, A có (8, 2), B có (2, 8)' },
  shares: { alphaA: 3 / 4, alphaB: 1 / 4, X: 10, Y: 10, e1: 8, e2: 2, why: 'Chương 3: A chi 3/4 cho x, B chi 1/4' },
  transfer: { alphaA: 3 / 4, alphaB: 1 / 4, X: 10, Y: 10, e1: 8, e2: 6, why: 'Chương 3: chuyển 4 đơn vị y từ B sang A' },
  p4: { alphaA: 1 / 2, alphaB: 1 / 2, X: 200, Y: 400, e1: 100, e2: 350, why: 'Bài 4: u = x₁x₂, eᴬ = (100, 350), eᴮ = (100, 50)' },
};
const share = (v) => frac(v);
const SPECS = [
  { k: 'alphaA', label: 'A: tỷ phần chi cho x (αᴬ)', min: 1 / 12, max: 11 / 12, step: 1 / 12, fmt: share },
  { k: 'alphaB', label: 'B: tỷ phần chi cho x (αᴮ)', min: 1 / 12, max: 11 / 12, step: 1 / 12, fmt: share },
  { k: 'e1', label: 'Endowment của A: x', min: 0, max: 10, step: 0.5 },
  { k: 'e2', label: 'Endowment của A: y', min: 0, max: 10, step: 0.5 },
];

export function mountEdgeworthLab(root, { idPrefix = 'ew' } = {}) {
  let S = { ...PRESETS.sym };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot box" viewBox="0 0 560 440" role="img" aria-label="Hộp Edgeworth: A tính từ góc dưới trái, B từ góc trên phải. Kéo điểm E để đổi endowment."><g></g></svg>
        ${legend([['l-green', 'Contract curve (MRSᴬ = MRSᴮ)'], ['l-blue', 'Ngân sách qua endowment'], ['l-ic', 'Đường bàng quan của A'], ['l-ink', 'Đường bàng quan của B', true], ['area-green', 'Vùng cả hai cùng có lợi so với E']])}
        <p class="notes-empty" style="margin:.5rem 0 0">Kéo điểm <b>E</b> bằng chuột hoặc ngón tay, hoặc dùng hai thanh trượt endowment bên phải.</p>
      </div>
      <div class="panel">
        <div class="seg">${Object.keys(PRESETS).map((k) => `<button type="button" data-preset="${k}" aria-pressed="false">${{ sym: '√xy', shares: '3/4 và 1/4', transfer: 'Sau chuyển y', p4: 'Bài 4' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Đổi endowment làm đổi <b>giá trị tài sản</b> của mỗi người, không chỉ điểm xuất phát; giá cân bằng đổi khi hai người có tỷ phần chi khác nhau.',
          'Đặt αᴬ = αᴮ: giá không đổi khi chuyển tài sản (chương 3, “Change one assumption”), nhưng phân bổ vẫn đổi.',
          'Điểm cân bằng luôn nằm trên contract curve; vùng tô xanh là các trao đổi cả hai cùng chấp nhận.',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);
  const svg = q('.box');
  let F; // current frame for drag inversion

  function draw() {
    const eA = [S.e1, S.e2], eB = [S.X - S.e1, S.Y - S.e2];
    const E = { alphaA: S.alphaA, alphaB: S.alphaB, eA, eB };
    F = frame({ H: 440, x: [0, S.X], y: [0, S.Y], xLabel: 'x của A →', yLabel: 'y của A ↑' });
    let g = F.svg + F.clip(`${idPrefix}-clip`);
    g += `<text x="${F.R}" y="${F.T - 4}" text-anchor="end" class="tick">← x của B · gốc B ở góc trên phải</text>`;
    g += `<g clip-path="url(#${idPrefix}-clip)">`;
    const ok = eA.every((v) => v >= 0) && eB.every((v) => v >= 0) && !(eA[0] === 0 && eA[1] === 0) && !(eB[0] === 0 && eB[1] === 0);
    let r = null;
    if (ok) {
      r = equilibrium(E);
      const uAe = utility(S.alphaA, eA[0], eA[1]), uBe = utility(S.alphaB, eB[0], eB[1]);
      const xs = sample((x) => x, 1e-3 * S.X, S.X * (1 - 1e-3), 240).map(([x]) => x);
      // Lens: above A's endowment IC and below B's endowment IC (in A's coordinates).
      const lower = (x) => icY(S.alphaA, uAe, x), upper = (x) => S.Y - icY(S.alphaB, uBe, S.X - x);
      const lens = xs.filter((x) => lower(x) < upper(x));
      if (lens.length > 1 && uAe > 0 && uBe > 0) {
        const pts = [...lens.map((x) => [x, lower(x)]), ...lens.reverse().map((x) => [x, upper(x)])];
        g += `<polygon class="area-green" points="${pts.map(([x, y]) => `${F.sx(x)},${F.sy(y)}`).join(' ')}"/>`;
      }
      g += polyline(xs.map((x) => [x, contractY(E, S.X, S.Y, x)]), 'l-green', F.sx, F.sy);
      // Budget line through endowment: x + p2 y = mA.
      g += polyline([[0, r.A.m / r.p2], [r.A.m, 0]], 'l-blue', F.sx, F.sy);
      for (const [u, cls] of [[uAe, 'l-ic'], [utility(S.alphaA, r.A.x, r.A.y), 'l-ic']]) if (u > 0) g += polyline(xs.map((x) => [x, icY(S.alphaA, u, x)]), cls, F.sx, F.sy);
      for (const u of [uBe, utility(S.alphaB, r.B.x, r.B.y)]) if (u > 0) g += polyline(xs.map((x) => [x, S.Y - icY(S.alphaB, u, S.X - x)]), 'l-ink dash', F.sx, F.sy);
    }
    g += '</g>';
    if (r) g += point(r.A.x, r.A.y, 'p-green', 'W', `Cân bằng: A = (${f(r.A.x)}, ${f(r.A.y)}), B = (${f(r.B.x)}, ${f(r.B.y)})`, F.sx, F.sy, 9, 16);
    g += `<g class="drag" style="cursor:grab">${point(S.e1, S.e2, 'p-ink', 'E', `Endowment A = (${f(S.e1)}, ${f(S.e2)})`, F.sx, F.sy)}<circle cx="${F.sx(S.e1)}" cy="${F.sy(S.e2)}" r="18" fill="transparent" stroke="none"/></g>`;
    svg.querySelector('g').innerHTML = g;

    q('.readout').innerHTML = r ? readout([
      ['Giá (p₁ = 1)', `p₂ = ${frac(r.p2)}`],
      ['Giá x theo y: r = p₁/p₂', frac(r.r)],
      ['Tài sản mᴬ, mᴮ (đơn vị x)', `${frac(r.A.m)}, ${frac(r.B.m)}`],
      ['A tiêu dùng', `(${frac(r.A.x)}, ${frac(r.A.y)})`],
      ['B tiêu dùng', `(${frac(r.B.x)}, ${frac(r.B.y)})`],
      ['MRSᴬ, MRSᴮ', `${frac(r.mrsA)}, ${frac(r.mrsB)}`, Math.abs(r.mrsA - r.mrsB) < 1e-9 ? 'ok' : 'warn'],
      ['Dư cầu (x, y)', `${f(r.excess[0], 9)}, ${f(r.excess[1], 9)}`, 'ok'],
      ['Lợi ích A: E → W', `${f(utility(S.alphaA, S.e1, S.e2), 3)} → ${f(utility(S.alphaA, r.A.x, r.A.y), 3)}`],
      ['Lợi ích B: E → W', `${f(utility(S.alphaB, S.X - S.e1, S.Y - S.e2), 3)} → ${f(utility(S.alphaB, r.B.x, r.B.y), 3)}`],
    ]) : readout([['Endowment', 'cần dương cho cả hai người', 'warn']]);
    q('.why').textContent = S.why || '';
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(PRESETS[b.dataset.preset].why === S.why)));
  }

  const setRanges = () => {
    const i1 = q(`#${idPrefix}-e1`), i2 = q(`#${idPrefix}-e2`);
    const st = (v) => (v > 50 ? 5 : 0.5);
    Object.assign(i1, { max: S.X, step: st(S.X) }); Object.assign(i2, { max: S.Y, step: st(S.Y) });
  };
  const sync = bind(root, S, SPECS, () => { S.why = ''; draw(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    Object.assign(S, PRESETS[b.dataset.preset]);
    setRanges(); sync(); draw();
  });

  // Drag the endowment point (pointer events cover mouse, pen and touch).
  let dragging = false;
  const toData = (ev) => {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    const x = ((p.x - F.L) / (F.R - F.L)) * S.X, y = ((F.B - p.y) / (F.B - F.T)) * S.Y;
    const snap = (v, max) => Math.min(max, Math.max(0, Math.round(v / (max > 50 ? 5 : 0.5)) * (max > 50 ? 5 : 0.5)));
    return [snap(x, S.X), snap(y, S.Y)];
  };
  svg.addEventListener('pointerdown', (ev) => {
    if (!ev.target.closest('.drag')) return;
    dragging = true; svg.setPointerCapture(ev.pointerId); ev.preventDefault();
  });
  svg.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    [S.e1, S.e2] = toData(ev); S.why = '';
    sync(); draw();
  });
  const stop = () => (dragging = false);
  svg.addEventListener('pointerup', stop); svg.addEventListener('pointercancel', stop);

  setRanges(); sync(); draw();
}
