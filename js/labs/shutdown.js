// Shutdown Lab (chapter 3): sunk versus avoidable fixed cost, supply, the shutdown price.
import { decide, threshold, mc } from '../models/shutdown.js';
import { frame, f, slider, bind, notice, readout, polyline, line, point, sample, legend, niceMax } from './kit.js';

const PRESETS = {
  p6: { Fs: 100, Fa: 20, a: 10, b: 1, p: 18, why: 'Bài 6: C = 100 + 20 + 10q + q², 100 chìm, 20 tránh được' },
  bakery: { Fs: 100, Fa: 16, a: 10, b: 1, p: 20, why: 'Chương 3: tiệm bánh, thuê 100 (chìm), phí mở cửa 16' },
};
const SPECS = [
  { k: 'p', label: 'Giá thị trường p', min: 0, max: 60, step: 0.5 },
  { k: 'Fs', label: 'Chi phí chìm Fs (trả dù đóng hay mở)', min: 0, max: 200, step: 5 },
  { k: 'Fa', label: 'Chi phí cố định tránh được Fa', min: 0, max: 60, step: 1 },
  { k: 'a', label: 'a trong chi phí biến đổi aq + bq²', min: 0, max: 30, step: 1 },
  { k: 'b', label: 'b trong chi phí biến đổi', min: 0.25, max: 3, step: 0.25 },
];
const REG = { operate: ['Mở cửa', 'ok'], shutdown: ['Đóng cửa', 'warn'], indifferent: ['Bàng quan: q = 0 hoặc q*', ''] };

export function mountShutdownLab(root, { idPrefix = 'sd' } = {}) {
  let S = { ...PRESETS.p6 };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot costs" viewBox="0 0 560 400" role="img" aria-label="Các đường chi phí trung bình, chi phí biên và giá"><g></g></svg>
        ${legend([['l-blue', 'MC = a + 2bq'], ['l-orange', 'Chi phí TB tránh được (Fa/q + a + bq)', true], ['l-ink', 'ATC kể cả chi phí chìm', true], ['l-ic', 'AVC = a + bq'], ['l-green', 'Giá p']])}
        <svg class="plot supply" viewBox="0 0 560 220" role="img" aria-label="Đường cung q(p) có bước nhảy tại giá đóng cửa" style="margin-top:1rem"><g></g></svg>
      </div>
      <div class="panel">
        <div class="seg">${Object.keys(PRESETS).map((k) => `<button type="button" data-preset="${k}" aria-pressed="false">${{ p6: 'Bài 6', bakery: 'Tiệm bánh' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <button type="button" class="btn small" data-atstar>Đặt p đúng bằng p*</button>
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Chi phí chìm Fs không đổi quyết định: kéo Fs, ngưỡng p* đứng yên.',
          'Ngưỡng là đáy của chi phí trung bình <b>tránh được</b>, không phải đáy AVC: kéo Fa về 0 để hai đáy trùng nhau.',
          'Tại p = p*, đóng và mở cho cùng lợi nhuận; đường cung có hai điểm ở giá đó (chương 3).',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function draw() {
    const P = { Fs: S.Fs, Fa: S.Fa, a: S.a, b: S.b };
    const d = decide(P, S.p), ps = threshold(P);
    const qMax = niceMax(Math.max(d.qStar, (ps - S.a) / (2 * S.b), 4) * 2);
    const yMax = niceMax(Math.max(S.p, ps, S.a + 2 * S.b * qMax * 0.6) * 1.15);
    const F = frame({ x: [0, qMax], y: [0, yMax], xLabel: 'q', yLabel: '$' });
    let g = F.svg + F.clip(`${idPrefix}-c1`) + `<g clip-path="url(#${idPrefix}-c1)">`;
    const lo = qMax / 400;
    g += polyline(sample((x) => S.a + S.b * x, 0, qMax), 'l-ic', F.sx, F.sy);
    g += polyline(sample((x) => (S.Fs + S.Fa) / x + S.a + S.b * x, lo, qMax), 'l-ink dot', F.sx, F.sy);
    g += polyline(sample((x) => S.Fa / x + S.a + S.b * x, lo, qMax), 'l-orange dash', F.sx, F.sy);
    g += polyline(sample((x) => mc(P, x), 0, qMax), 'l-blue', F.sx, F.sy);
    g += line(0, S.p, qMax, S.p, 'l-green', F.sx, F.sy);
    g += line(0, ps, qMax, ps, 'grid', F.sx, F.sy);
    g += '</g>';
    g += `<text class="lbl" x="${F.R - 4}" y="${F.sy(ps) - 6}" text-anchor="end">p* = ${f(ps, 3)}</text>`;
    if (d.qStar > 0) g += point(d.qStar, S.p, d.regime === 'operate' ? 'p-blue' : 'p-orange', 'q*', `q* = ${f(d.qStar)}`, F.sx, F.sy);
    q('.costs g').innerHTML = g;

    // Supply curve q(p): p vertical.
    const pMax = 60;
    const G = frame({ H: 220, x: [0, niceMax((pMax - S.a) / (2 * S.b))], y: [0, pMax], xLabel: 'q', yLabel: 'p' });
    let h = G.svg;
    h += line(0, 0, 0, Math.min(ps, pMax), 'l-blue', G.sx, G.sy);
    if (ps < pMax) h += polyline(Array.from({ length: 61 }, (_, k) => { const pp = ps + ((pMax - ps) * k) / 60; return [(pp - S.a) / (2 * S.b), pp]; }), 'l-blue', G.sx, G.sy);
    h += `<line class="grid" x1="${G.L}" y1="${G.sy(ps)}" x2="${G.sx((ps - S.a) / (2 * S.b))}" y2="${G.sy(ps)}" style="stroke-dasharray:3 3"/>`;
    h += point(d.q, Math.min(S.p, pMax), 'p-green', '', `p = ${f(S.p)}, cung ${d.supplySet.map((x) => f(x)).join(' hoặc ')}`, G.sx, G.sy);
    h += `<text class="lbl" x="${G.R}" y="${G.T + 12}" text-anchor="end">Đường cung: 0 dưới p*, MC trên p*</text>`;
    q('.supply g').innerHTML = h;

    q('.readout').innerHTML = readout([
      ['Quyết định', REG[d.regime][0], REG[d.regime][1]],
      ['q* nếu mở (p = MC)', f(d.qStar, 3)],
      ['Lợi nhuận nếu mở', f(d.operate, 3)],
      ['Lợi nhuận nếu đóng (= −Fs)', f(d.close, 3)],
      ['Mở hơn đóng', f(d.gain, 3), d.gain > 1e-9 ? 'ok' : d.gain < -1e-9 ? 'warn' : ''],
      ['Ngưỡng p* = a + 2√(b·Fa)', f(ps, 4)],
    ]);
    q('.why').textContent = S.why || '';
    root.querySelectorAll('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(PRESETS[b.dataset.preset].why === S.why)));
  }

  const sync = bind(root, S, SPECS, () => { S.why = ''; draw(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset],[data-atstar]');
    if (!b) return;
    if (b.dataset.atstar != null) S.p = threshold(S); else Object.assign(S, PRESETS[b.dataset.preset]);
    sync(); draw();
  });
  sync(); draw();
}
