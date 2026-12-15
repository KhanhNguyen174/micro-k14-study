// KKT Lab (chapter 0, §8.2): which constraint binds, and the multiplier as a shadow price.
import { solve, along } from '../models/kkt.js';
import { frame, f, frac, slider, bind, notice, readout, polyline, line, point, sample, legend, niceMax } from './kit.js';

const PRESETS = {
  corner: { a: 4, p: 1, m: 2, c: 10, capOn: false, why: 'Chương 0 §8.2: p = 1, m = 2, tiếp xúc ở x = 3 không khả thi' },
  both: { a: 4, p: 2, m: 4, c: 10, capOn: false, why: 'Mua cả hai hàng: x = 4/p − 1, y = m − 4 + p' },
  noX: { a: 4, p: 5, m: 6, c: 10, capOn: false, why: 'Chương 0 §8.3: p = 5, m = 6, không mua dịch vụ' },
  cap: { a: 4, p: 1, m: 10, c: 1, capOn: true, why: 'Thêm cap x ≤ 1: μ là giá bóng của cap' },
};
const SPECS = [
  { k: 'p', label: 'Giá dịch vụ p', min: 0.25, max: 6, step: 0.25 },
  { k: 'm', label: 'Thu nhập m', min: 0.5, max: 12, step: 0.5 },
  { k: 'a', label: 'u = a·ln(1 + x) + y: a', min: 1, max: 8, step: 0.5 },
  { k: 'c', label: 'Cap c', min: 0.25, max: 10, step: 0.25 },
];
const REG = { 'only-y': 'Chỉ mua y (x = 0)', both: 'Mua cả hai (nghiệm trong)', 'only-x': 'Chỉ mua x (y = 0)', cap: 'Cap chặt (x = c)' };

export function mountKktLab(root, { idPrefix = 'kk' } = {}) {
  let S = { ...PRESETS.corner };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot along" viewBox="0 0 560 360" role="img" aria-label="Lợi ích dọc đường ngân sách"><g></g></svg>
        ${legend([['l-blue', 'Lợi ích dọc ngân sách F(x), phần khả thi'], ['l-ic', 'Phần không khả thi', true], ['l-ink', 'Cap x = c', true]])}
        <table class="decomp" style="margin-top:1rem"><caption class="sr-only">Ràng buộc, độ lỏng và multiplier</caption>
          <thead><tr><th scope="col">Ràng buộc</th><th scope="col">Độ lỏng</th><th scope="col">Multiplier</th><th scope="col">Bù trừ (complementary slackness)</th></tr></thead><tbody class="kkt"></tbody></table>
      </div>
      <div class="panel">
        <div class="seg">${Object.keys(PRESETS).map((k) => `<button type="button" data-preset="${k}" aria-pressed="false">${{ corner: 'Góc y = 0', both: 'Trong', noX: 'Góc x = 0', cap: 'Cap' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <label class="toggle"><input type="checkbox" data-k="capOn"><span>Thêm ràng buộc x ≤ c</span></label>
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Tìm tập ràng buộc chặt trước, rồi dùng dấu của multiplier để nhận hay loại phương án (bảng ba trường hợp của chương 0).',
          'Đặt p = 1, m = 3: y = 0 vẫn chặt nhưng β = 0. Multiplier bằng 0 không có nghĩa là ràng buộc lỏng.',
          'λ là lợi ích tăng thêm khi có thêm một đồng; μ là giá trị của một đơn vị cap nới thêm. Đơn vị: lợi ích, không phải tiền.',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function draw() {
    q(`[data-k="c"]`).hidden = !S.capOn;
    const P = { a: S.a, p: S.p, m: S.m, c: S.capOn ? S.c : Infinity };
    const r = solve(P);
    const xEnd = Math.min(r.xb, P.c);
    const XM = niceMax(Math.max(r.xb, r.x0, 1) * 1.1);
    const pts = sample((x) => along(P, x), 0, XM, 300);
    const ys = pts.map(([, y]) => y);
    const y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.08 || 1;
    const F = frame({ H: 360, x: [0, XM], y: [y0 - pad, y1 + pad], xLabel: 'x (y = m − px)', yLabel: 'u' });
    let g = F.svg + F.clip(`${idPrefix}-c`) + `<g clip-path="url(#${idPrefix}-c)">`;
    g += polyline(pts.filter(([x]) => x <= xEnd + 1e-9), 'l-blue', F.sx, F.sy);
    g += polyline(pts.filter(([x]) => x >= xEnd - 1e-9), 'l-ic dash', F.sx, F.sy);
    if (S.capOn) g += line(S.c, y0 - pad, S.c, y1 + pad, 'l-ink dot', F.sx, F.sy);
    g += line(r.xb, y0 - pad, r.xb, y1 + pad, 'grid', F.sx, F.sy);
    g += '</g>';
    g += `<text class="tick" x="${F.sx(r.xb) - 4}" y="${F.T + 12}" text-anchor="end">x = m/p (y = 0)</text>`;
    if (r.x0 > xEnd + 1e-9 && r.x0 <= XM) g += point(r.x0, along(P, r.x0), 'p-ink', 'tiếp xúc (không khả thi)', `x = ${f(r.x0)} cần y = ${f(S.m - S.p * r.x0)}`, F.sx, F.sy, -60, -10);
    g += point(r.x, r.u, 'p-green', 'x*', `Tối ưu: x = ${f(r.x)}, y = ${f(r.y)}`, F.sx, F.sy, 8, 16);
    q('.along g').innerHTML = g;

    const row = (name, slack, mult, sym) => {
      const binding = Math.abs(slack) < 1e-9;
      const ok = Math.abs(slack * mult) < 1e-9 && mult >= -1e-9;
      return `<tr><td>${name}</td><td>${binding ? 'chặt (0)' : f(slack, 3)}</td><td>${sym} = ${frac(mult)}</td><td class="${ok ? '' : 'warn'}">${ok ? '✓' : '✗'} ${f(slack * mult, 3)}</td></tr>`;
    };
    q('.kkt').innerHTML = [
      row('Ngân sách m − px − y ≥ 0', r.slack.budget, r.lam, 'λ'),
      ...(S.capOn ? [row('Cap c − x ≥ 0', r.slack.cap, r.mu, 'μ')] : []),
      row('x ≥ 0', r.slack.x, r.alpha, 'α'),
      row('y ≥ 0', r.slack.y, r.beta, 'β'),
    ].join('');
    q('.readout').innerHTML = readout([
      ['Trường hợp', REG[r.regime]], ['(x*, y*)', `(${frac(r.x)}, ${frac(r.y)})`], ['Tiếp xúc bỏ qua ràng buộc', `x = ${frac(r.x0)}`],
      ['λ (giá bóng của 1 đồng)', frac(r.lam)], ...(S.capOn ? [['μ (giá bóng của cap)', frac(r.mu)]] : []),
    ]);
    q('.why').textContent = S.why || '';
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(PRESETS[b.dataset.preset].why === S.why)));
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
