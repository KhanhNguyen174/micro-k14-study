// Production Lab (chapter 2): isoquant and isocost, short-run versus long-run cost, MC through min AC.
import { costMin, costSR, costLR, isoK, laborFor, deriv } from '../models/production.js';
import { frame, f, slider, bind, notice, readout, polyline, line, point, sample, legend, niceMax, seg } from './kit.js';

const PRESETS = {
  p3: { form: 'cd', alpha: 0.5, beta: 0.5, a: 0.5, rho: 0.5, w: 36, r: 9, q: 8, Kbar: 16, why: 'Bài 3 và chương 2: f = √(LK), w = 36, r = 9, K̄ = 16' },
  ces: { form: 'ces', alpha: 0.5, beta: 0.5, a: 0.5, rho: 0.5, w: 10, r: 10, q: 10, Kbar: 12, why: 'Chương 2: CES với ρ = ½ (độ co giãn thay thế 2)' },
};
const SPECS = [
  { k: 'alpha', label: 'α (mũ của L)', min: 0.1, max: 1.2, step: 0.05 },
  { k: 'beta', label: 'β (mũ của K)', min: 0.1, max: 1.2, step: 0.05 },
  { k: 'a', label: 'a (trọng số của L)', min: 0.1, max: 0.9, step: 0.05 },
  { k: 'rho', label: 'ρ (độ co giãn thay thế = 1/(1−ρ))', min: -2, max: 0.9, step: 0.1 },
  { k: 'w', label: 'Tiền công w', min: 1, max: 60, step: 1 },
  { k: 'r', label: 'Giá thuê vốn r', min: 1, max: 60, step: 1 },
  { k: 'q', label: 'Sản lượng mục tiêu q', min: 1, max: 30, step: 0.5 },
  { k: 'Kbar', label: 'Vốn cố định ngắn hạn K̄', min: 1, max: 60, step: 1 },
];

export function mountProductionLab(root, { idPrefix = 'pr' } = {}) {
  let S = { ...PRESETS.p3 };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot inputs" viewBox="0 0 560 400" role="img" aria-label="Isoquant, isocost và lựa chọn đầu vào"><g></g></svg>
        ${legend([['l-blue', 'Isoquant f(L, K) = q'], ['l-orange', 'Isocost dài hạn qua điểm tối ưu', true], ['l-ink', 'Vốn cố định K̄', true], ['l-ic', 'Isocost ngắn hạn']])}
        <svg class="plot costs" viewBox="0 0 560 300" role="img" aria-label="Chi phí trung bình và chi phí biên" style="margin-top:1rem"><g></g></svg>
        ${legend([['l-ink', 'AC ngắn hạn (kể cả rK̄)'], ['l-blue', 'MC ngắn hạn'], ['l-green', 'AC dài hạn', true]])}
      </div>
      <div class="panel">
        <div class="seg">${Object.keys(PRESETS).map((k) => `<button type="button" data-preset="${k}" aria-pressed="false">${{ p3: 'Bài 3', ces: 'CES ρ = ½' }[k]}</button>`).join('')}</div>
        ${seg('form', [['cd', 'Cobb–Douglas'], ['ces', 'CES']])}
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Isocost tiếp xúc isoquant: MRTS = w/r. Tăng w: điểm tối ưu trượt về phía nhiều K hơn trên cùng isoquant.',
          'Kéo q tới mức mà K̄ là tối ưu dài hạn (bài 3: q = 8): chi phí ngắn hạn chạm chi phí dài hạn, khoảng cách bằng 0.',
          'MC ngắn hạn cắt AC ngắn hạn tại đáy của AC, vì AC′ = (MC − AC)/q.',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function draw() {
    const T = S.form === 'cd' ? { form: 'cd', alpha: S.alpha, beta: S.beta } : { form: 'ces', a: S.a, rho: S.rho };
    root.querySelectorAll('.ctl[data-k]').forEach((c) => { const k = c.dataset.k; c.hidden = S.form === 'cd' ? ['a', 'rho'].includes(k) : ['alpha', 'beta'].includes(k); });
    const LR = costMin(T, S.w, S.r, S.q);
    const Lsr = laborFor(T, S.q, S.Kbar), Csr = costSR(T, S.w, S.r, S.Kbar, S.q);
    const reach = Number.isFinite(Lsr);
    const M = niceMax(Math.max(LR.L * 2.2, LR.K * 2.2, S.Kbar * 1.25, reach ? Lsr * 1.15 : 0, 1));
    const F = frame({ x: [0, M], y: [0, M], xLabel: 'L', yLabel: 'K' });
    let g = F.svg + F.clip(`${idPrefix}-c1`) + `<g clip-path="url(#${idPrefix}-c1)">`;
    g += polyline(sample((L) => isoK(T, S.q, L), M / 600, M, 300).filter(([, K]) => K != null && K < M * 3), 'l-blue', F.sx, F.sy);
    g += line(0, LR.C / S.r, LR.C / S.w, 0, 'l-orange dash', F.sx, F.sy);
    g += line(0, S.Kbar, M, S.Kbar, 'l-ink dot', F.sx, F.sy);
    if (reach) g += line(0, Csr / S.r, Csr / S.w, 0, 'l-ic', F.sx, F.sy);
    g += '</g>';
    g += point(LR.L, LR.K, 'p-blue', 'LR', `Dài hạn: L = ${f(LR.L)}, K = ${f(LR.K)}`, F.sx, F.sy);
    if (reach) g += point(Lsr, S.Kbar, 'p-orange', 'SR', `Ngắn hạn: L = ${f(Lsr)}, K̄ = ${f(S.Kbar)}`, F.sx, F.sy, 8, 16);
    q('.inputs g').innerHTML = g;

    // Output at which K̄ is long-run optimal (bisection on K(q)).
    let lo = 1e-6, hi = 1;
    while (costMin(T, S.w, S.r, hi).K < S.Kbar && hi < 1e6) hi *= 2;
    for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (costMin(T, S.w, S.r, mid).K < S.Kbar) lo = mid; else hi = mid; }
    const qT = (lo + hi) / 2;

    const QX = niceMax(Math.max(S.q, qT) * 2);
    const acSR = (x) => costSR(T, S.w, S.r, S.Kbar, x) / x, mcSR = (x) => deriv((z) => costSR(T, S.w, S.r, S.Kbar, z), x), acLR = (x) => costLR(T, S.w, S.r, x) / x;
    const pts = sample((x) => x, QX / 200, QX, 200).map(([x]) => x);
    const ys = pts.flatMap((x) => [acLR(x), acSR(x)]).filter(Number.isFinite);
    const YM = niceMax(Math.min(Math.max(...ys.slice(0, 60)), (acLR(qT) || 1) * 4) * 1.1);
    const G = frame({ H: 300, x: [0, QX], y: [0, YM], xLabel: 'q', yLabel: '$/đv' });
    let h = G.svg + G.clip(`${idPrefix}-c2`) + `<g clip-path="url(#${idPrefix}-c2)">`;
    h += polyline(pts.map((x) => [x, acLR(x)]), 'l-green dash', G.sx, G.sy);
    h += polyline(pts.map((x) => [x, acSR(x)]).filter(([, y]) => Number.isFinite(y)), 'l-ink', G.sx, G.sy);
    h += polyline(pts.map((x) => [x, mcSR(x)]).filter(([, y]) => Number.isFinite(y)), 'l-blue', G.sx, G.sy);
    h += line(S.q, 0, S.q, YM, 'grid', G.sx, G.sy);
    h += '</g>';
    let qMin = pts[0];
    for (const x of pts) if (acSR(x) < acSR(qMin)) qMin = x;
    h += point(qMin, acSR(qMin), 'p-ink', 'min AC', `AC ngắn hạn nhỏ nhất ≈ ${f(acSR(qMin))} tại q ≈ ${f(qMin)}`, G.sx, G.sy);
    q('.costs g').innerHTML = h;

    q('.readout').innerHTML = readout([
      ['Dài hạn (L, K)', `(${f(LR.L, 3)}, ${f(LR.K, 3)})`],
      ['K/L tối ưu', f(LR.ratio, 4)],
      ['C dài hạn', f(LR.C, 3)],
      ['Ngắn hạn L với K̄', reach ? f(Lsr, 3) : 'không đạt được q', reach ? '' : 'warn'],
      ['C ngắn hạn', reach ? f(Csr, 3) : '–'],
      ['C ngắn hạn − dài hạn', reach ? f(Csr - LR.C, 3) : '–', reach && Math.abs(Csr - LR.C) < 1e-6 ? 'ok' : ''],
      ['MC ngắn hạn tại q', reach ? f(mcSR(S.q), 3) : '–'],
      ['q tại đó K̄ là tối ưu', f(qT, 3)],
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
