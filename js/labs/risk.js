// Risk Lab (chapter 7): expected utility, certainty equivalent, risk premium, insurance demand.
import { U, evaluate, insurance } from '../models/risk.js';
import { frame, f, frac, slider, bind, notice, readout, polyline, line, point, sample, legend, seg } from './kit.js';

const PRESETS = {
  p11: { kind: 'sqrt', g: 2, w1: 100, w2: 400, p2: 0.5, w: 100, D: 64, s: 0.25, k: 1 / 3, why: 'Bài 11: u = √w, 100 hoặc 400 với xác suất ½' },
  acc: { kind: 'sqrt', g: 2, w1: 36, w2: 100, p2: 0.75, w: 100, D: 64, s: 0.25, k: 0.25, why: 'Chương 7: tài sản 100, mất 64 với xác suất ¼, u = √w' },
  ins: { kind: 'ln', g: 1, w1: 36, w2: 100, p2: 0.75, w: 100, D: 64, s: 0.25, k: 1 / 3, why: 'Chương 7: cầu bảo hiểm với u = ln w, giá k = 1/3 mỗi đồng bồi thường' },
};
const SPECS = [
  { k: 'g', label: 'Tham số độ ngại rủi ro', min: 0.1, max: 4, step: 0.1 },
  { k: 'w1', label: 'Kết quả thấp w₁', min: 1, max: 400, step: 1 },
  { k: 'w2', label: 'Kết quả cao w₂', min: 1, max: 600, step: 1 },
  { k: 'p2', label: 'Xác suất của w₂', min: 0.05, max: 0.95, step: 0.05 },
  { k: 'k', label: 'Bảo hiểm: giá k mỗi đồng bồi thường', min: 0.05, max: 0.95, step: 0.01 },
];

export function mountRiskLab(root, { idPrefix = 'rk' } = {}) {
  let S = { ...PRESETS.p11 };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot util" viewBox="0 0 560 400" role="img" aria-label="Hàm lợi ích, dây cung và đương lượng chắc chắn"><g></g></svg>
        ${legend([['l-blue', 'u(w)'], ['l-orange', 'Dây cung giữa hai kết quả', true], ['l-green', 'Phần bù rủi ro RP = E[W] − CE']])}
        <svg class="plot dem" viewBox="0 0 560 260" role="img" aria-label="Cầu bảo hiểm theo giá k" style="margin-top:1rem"><g></g></svg>
        ${legend([['l-blue', 'Lượng bảo hiểm tối ưu x*(k), tài sản 100, tổn thất 64, xác suất ¼'], ['l-ink', 'Giá công bằng k = s', true]])}
      </div>
      <div class="panel">
        ${seg('kind', [['sqrt', '√w'], ['ln', 'ln w'], ['crra', 'CRRA'], ['cara', 'CARA']])}
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">${Object.keys(PRESETS).map((k) => `<button type="button" class="btn small" data-preset="${k}">${{ p11: 'Bài 11', acc: 'Tai nạn', ins: 'Cầu bảo hiểm' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Đi trên dây cung tới E[W], đọc EU, rồi đi ngang tới đường cong để đọc CE. Khoảng ngang là RP, đo bằng tiền (chương 7).',
          'Hàm lợi ích tuyến tính (CRRA tham số nhỏ) làm dây cung trùng đường cong: RP ≈ 0.',
          'Cầu bảo hiểm: k = s cho bảo hiểm toàn phần; k > 25/52 thì không mua cả đồng đầu tiên (u = ln w).',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function draw() {
    q(`[data-k="g"]`).hidden = !['crra', 'cara'].includes(S.kind);
    if (S.kind === 'cara') Object.assign(q(`#${idPrefix}-g`), { min: 0.005, max: 0.1, step: 0.005 });
    else Object.assign(q(`#${idPrefix}-g`), { min: 0.1, max: 4, step: 0.1 });
    const spec = { kind: S.kind, g: S.g };
    const fU = U(spec);
    const lo = Math.min(S.w1, S.w2), hi = Math.max(S.w1, S.w2);
    const r = evaluate(spec, [{ w: S.w1, p: 1 - S.p2 }, { w: S.w2, p: S.p2 }]);
    // Zoom on the lottery's range so the horizontal gap CE → E[W] (the premium) is visible.
    const span = Math.max(hi - lo, 1), W0 = Math.max(0, lo - 0.25 * span), W1 = hi + 0.15 * span;
    const ys = sample((w) => fU.u(w), Math.max(W0, 1e-6), W1, 200).map(([, y]) => y);
    const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.06 || 1;
    const F = frame({ x: [W0, W1], y: [y0 - pad, y1 + pad], xLabel: 'w', yLabel: 'u' });
    let g = F.svg + F.clip(`${idPrefix}-c1`) + `<g clip-path="url(#${idPrefix}-c1)">`;
    g += polyline(sample((w) => fU.u(w), Math.max(W0, 1e-6), W1, 240), 'l-blue', F.sx, F.sy);
    g += line(S.w1, fU.u(S.w1), S.w2, fU.u(S.w2), 'l-orange dash', F.sx, F.sy);
    g += line(r.CE, r.EU, r.EW, r.EU, 'l-green', F.sx, F.sy);
    g += line(r.EW, y0 - pad, r.EW, r.EU, 'grid', F.sx, F.sy) + line(r.CE, y0 - pad, r.CE, r.EU, 'grid', F.sx, F.sy);
    g += '</g>';
    g += point(r.EW, r.EU, 'p-orange', 'E[W]', `E[W] = ${f(r.EW)}, EU = ${f(r.EU, 4)}`, F.sx, F.sy, 8, 16);
    g += point(r.CE, r.EU, 'p-green', 'CE', `CE = ${f(r.CE)}`, F.sx, F.sy, -26, -8);
    q('.util g').innerHTML = g;

    // Insurance demand curve for the chapter-7 accident (w=100, D=64, s=1/4) with this utility.
    const base = { w: 100, D: 64, s: 0.25 };
    const ks = Array.from({ length: 181 }, (_, i) => 0.05 + (0.9 * i) / 180);
    const G = frame({ H: 260, x: [0, 64], y: [0, 1], xLabel: 'x (bồi thường mua)', yLabel: 'k' });
    let h = G.svg + G.clip(`${idPrefix}-c2`) + `<g clip-path="url(#${idPrefix}-c2)">`;
    h += polyline(ks.map((k) => [insurance(spec, { ...base, k }).x, k]), 'l-blue', G.sx, G.sy);
    h += line(0, 0.25, 64, 0.25, 'l-ink dot', G.sx, G.sy) + '</g>';
    const I = insurance(spec, { ...base, k: S.k });
    h += point(I.x, S.k, 'p-orange', `x* = ${f(I.x)}`, `k = ${f(S.k, 3)}: mua ${f(I.x, 3)}`, G.sx, G.sy, I.x > 50 ? -70 : 8, -8);
    q('.dem g').innerHTML = h;

    q('.readout').innerHTML = readout([
      ['E[W]', f(r.EW, 3)], ['EU', f(r.EU, 5)], ['CE = u⁻¹(EU)', f(r.CE, 3)], ['RP = E[W] − CE', f(r.RP, 3), r.RP > 1e-9 ? 'ok' : ''],
      ['A(E[W]) = −u″/u′', f(r.A, 5)], ['R(E[W]) = w·A', f(r.R, 4)],
      [`Bảo hiểm ở k = ${frac(S.k)}`, `x* = ${f(I.x, 3)}`], ['Tài sản khi an toàn / khi tai nạn', `${f(I.wg, 2)} / ${f(I.wb, 2)}`],
      ['Phí tối đa cho bảo hiểm toàn phần', f(I.maxFullPremium, 3)],
    ]);
    q('.why').textContent = S.why || '';
  }

  const sync = bind(root, S, SPECS, (k) => {
    S.why = '';
    if (k === 'kind') S.g = S.kind === 'cara' ? 0.02 : 2;
    draw();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (!b) return;
    Object.assign(S, PRESETS[b.dataset.preset]);
    draw(); sync();
  });
  draw(); sync();
}
