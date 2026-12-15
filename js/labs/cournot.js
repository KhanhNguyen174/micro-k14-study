// Cournot / Stackelberg Lab (chapter 5): reaction curves, equilibrium points, structure table.
import { cournot2, stackelberg, cournotN, compare, br } from '../models/cournot.js';
import { frame, f, frac, slider, bind, notice, readout, polyline, point, sample, niceMax, legend } from './kit.js';

const PRESETS = {
  p7: { a: 100, b: 1, c1: 20, c2: 20, n: 3, why: 'Bài 7: p = 100 − Q, c = 20' },
  ch5: { a: 100, b: 1, c1: 10, c2: 10, n: 3, why: 'Chương 5: a = 100, b = 1, c = 10' },
  asym: { a: 100, b: 1, c1: 10, c2: 25, n: 3, why: 'Chương 5: chi phí khác nhau (10, 25)' },
  out: { a: 100, b: 1, c1: 10, c2: 60, n: 3, why: 'Chương 5: c₂ = 60, hãng 2 không sản xuất' },
};
const SPECS = [
  { k: 'a', label: 'Tung độ cầu a', min: 40, max: 200, step: 5 },
  { k: 'b', label: 'Độ dốc cầu b', min: 0.5, max: 4, step: 0.5 },
  { k: 'c1', label: 'Chi phí biên hãng 1 (c₁)', min: 0, max: 100, step: 1 },
  { k: 'c2', label: 'Chi phí biên hãng 2 (c₂)', min: 0, max: 100, step: 1 },
  { k: 'n', label: 'Số hãng n (Cournot đối xứng, c = c₁)', min: 1, max: 10, step: 1 },
];
const NAMES = { monopoly: 'Độc quyền', cournot: 'Cournot (2 hãng)', stackelberg: 'Stackelberg', competitive: 'Cạnh tranh' };

export function mountCournotLab(root, { idPrefix = 'co' } = {}) {
  let S = { ...PRESETS.p7, showS: true };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot rx" viewBox="0 0 560 420" role="img" aria-label="Đường phản ứng của hai hãng"><g></g></svg>
        ${legend([['l-blue', 'Phản ứng hãng 1: q₁(q₂)'], ['l-orange', 'Phản ứng hãng 2: q₂(q₁)', true], ['l-ink', 'Đường đồng lợi nhuận của hãng dẫn đầu qua điểm Stackelberg', true]])}
        <div class="tbl" style="margin-top:1rem;overflow-x:auto"></div>
      </div>
      <div class="panel">
        <div class="seg">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" data-preset="${k}" aria-pressed="false">${{ p7: 'Bài 7', ch5: 'c = 10', asym: 'c khác nhau', out: 'Hãng 2 rút' }[k]}</button>`).join('')}</div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        ${SPECS.map((s) => slider(idPrefix, s)).join('')}
        <label class="toggle"><input type="checkbox" data-k="showS"><span>Hiện Stackelberg (hãng 1 đi trước)</span></label>
        <dl class="readout" aria-live="polite"></dl>
        ${notice([
          'Đường phản ứng của hãng 1 vẽ theo trục q₁ nằm ngang nên trông dốc −2, dù mỗi đơn vị của đối thủ chỉ làm q₁ giảm ½ (chương 5).',
          'Stackelberg: hãng dẫn đầu chọn điểm tốt nhất <b>trên đường phản ứng của hãng theo sau</b>; đường đồng lợi nhuận tiếp xúc với đường đó.',
          'Tăng c₂ dần tới 60: q₂ chạm 0 và hãng 1 thành độc quyền với q₁ = 45. Đừng chỉ thay số âm bằng 0 mà giữ nguyên q₁ cũ.',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function draw() {
    const P = { a: S.a, b: S.b, c1: S.c1, c2: S.c2 };
    const C = cournot2(P), St = stackelberg(P);
    const M = niceMax(Math.max((S.a - S.c1) / S.b, (S.a - S.c2) / S.b, 1) * 1.04);
    const F = frame({ H: 420, x: [0, M], y: [0, M], xLabel: 'q₁', yLabel: 'q₂' });
    let g = F.svg + F.clip(`${idPrefix}-clip`) + `<g clip-path="url(#${idPrefix}-clip)">`;
    g += polyline(sample((q2) => br(P, S.c1, q2), 0, M).map(([q2, q1]) => [q1, q2]), 'l-blue', F.sx, F.sy);
    g += polyline(sample((q1) => br(P, S.c2, q1), 0, M), 'l-orange dash', F.sx, F.sy);
    if (S.showS && St.q1 > 0) {
      const pi = St.pi1;
      g += polyline(sample((q1) => (q1 > 0 ? (S.a - S.c1 - S.b * q1 - pi / q1) / S.b : NaN), 0.01, M, 400).filter(([, y]) => y >= 0), 'l-ink dot', F.sx, F.sy);
    }
    g += '</g>';
    g += point(C.q1, C.q2, 'p-green', 'Cournot', `Cournot (${f(C.q1)}, ${f(C.q2)})`, F.sx, F.sy);
    if (S.showS) g += point(St.q1, St.q2, 'p-orange', 'Stackelberg', `Stackelberg (${f(St.q1)}, ${f(St.q2)})`, F.sx, F.sy, 8, 18);
    q('.rx g').innerHTML = g;

    q('.readout').innerHTML = readout([
      ['Cournot (q₁, q₂)', `(${frac(C.q1)}, ${frac(C.q2)})`],
      ['Giá, lợi nhuận', `p = ${frac(C.p)} · π = (${frac(C.pi1)}, ${frac(C.pi2)})`],
      ...(C.regime !== 'interior' ? [['Ghi chú', C.regime === 'firm2-out' ? 'hãng 2 không sản xuất' : C.regime === 'firm1-out' ? 'hãng 1 không sản xuất' : 'không hãng nào sản xuất', 'warn']] : []),
      ...(S.showS ? [['Stackelberg (q₁, q₂)', `(${frac(St.q1)}, ${frac(St.q2)})`], ['Giá, lợi nhuận', `p = ${frac(St.p)} · π = (${frac(St.pi1)}, ${frac(St.pi2)})`]] : []),
    ]);

    const N = cournotN(P, S.c1, S.n);
    const nRow = `<p class="notes-empty" style="margin:.75rem 0 0">Cournot ${S.n} hãng đối xứng (c = ${f(S.c1)}): mỗi hãng q = ${frac(N.q)}, giá p = ${frac(N.p)}, lợi nhuận mỗi hãng ${frac(N.pi)}.</p>`;
    if (S.c1 === S.c2) {
      const rows = compare(P, S.c1);
      q('.tbl').innerHTML = `<table class="decomp"><caption class="sr-only">So sánh bốn cấu trúc thị trường</caption>
        <thead><tr><th scope="col">Cấu trúc (c = ${f(S.c1)})</th><th scope="col">Q</th><th scope="col">p</th><th scope="col">Lợi nhuận</th><th scope="col">CS</th><th scope="col">Tổng thặng dư</th><th scope="col">DWL</th></tr></thead>
        <tbody>${rows.map((r) => `<tr><td>${NAMES[r.name]}</td><td>${frac(r.Q)}</td><td>${frac(r.p)}</td><td>${r.profits.map((x) => frac(x)).join(' / ')}</td><td>${frac(r.cs)}</td><td>${frac(r.ts)}</td><td>${frac(r.dwl)}</td></tr>`).join('')}</tbody></table>${nRow}`;
    } else {
      q('.tbl').innerHTML = `<p class="notes-empty">Đặt c₁ = c₂ để so sánh độc quyền, Cournot, Stackelberg và cạnh tranh như bài 7.</p>${nRow}`;
    }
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
