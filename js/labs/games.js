// Game Lab (chapter 5): editable payoff matrix, best responses, pure and mixed Nash.
import { nash, bestResponses, mixed2x2, isDegenerate } from '../models/games.js';
import { frame, frac, tex, notice, seg, point } from './kit.js';
import { renderMath } from '../math.js';

const PRESETS = {
  standards: { size: 2, rows: ['A', 'B'], cols: ['A', 'B'], A: [[3, 0], [0, 1]], B: [[2, 0], [0, 4]], why: 'Chương 5: chọn chuẩn công nghệ' },
  bos: { size: 2, rows: ['O', 'F'], cols: ['O', 'F'], A: [[2, 0], [0, 1]], B: [[1, 0], [0, 2]], why: 'Bài 8: Opera / Football' },
  pennies: { size: 2, rows: ['H', 'T'], cols: ['H', 'T'], A: [[1, -1], [-1, 1]], B: [[-1, 1], [1, -1]], why: 'Chương 5: matching pennies' },
  dilemma: { size: 2, rows: ['Giữ', 'Cắt'], cols: ['Giữ', 'Cắt'], A: [[3, 0], [4, 1]], B: [[3, 4], [0, 1]], why: 'Chương 5: giữ giá hay cắt giá' },
  rps: { size: 3, rows: ['R', 'P', 'S'], cols: ['R', 'P', 'S'], A: [[0, -1, 1], [1, 0, -1], [-1, 1, 0]], B: [[0, 1, -1], [-1, 0, 1], [1, -1, 0]], why: '3×3: oẳn tù tì (rock–paper–scissors)' },
};
const clone = (p) => JSON.parse(JSON.stringify(p));
const prob = (v) => frac(v);

export function mountGamesLab(root, { idPrefix = 'gl' } = {}) {
  let S = clone(PRESETS.bos);
  root.innerHTML = `
    <div class="lab">
      <div>
        <div class="matrix"></div>
        <p class="notes-empty" style="margin:.5rem 0 0;text-align:center">Mỗi ô: <span style="color:var(--s-blue);font-weight:600">payoff hàng</span>, <span style="color:var(--s-orange);font-weight:600">payoff cột</span>. Số gạch chân = best response. Ô viền lục = Nash thuần.</p>
        <svg class="plot br-plot" viewBox="0 0 560 380" role="img" aria-label="Best response của hai người chơi trong hình vuông xác suất" style="margin-top:1rem"><g></g></svg>
        <ul class="legend br-legend">
          <li><i class="l-blue"></i>Best response của hàng</li><li><i class="l-orange" style="border-top-style:dashed"></i>Best response của cột</li><li><i class="l-green"></i>Giao điểm = Nash</li>
        </ul>
      </div>
      <div class="panel">
        ${seg('preset', [['bos', 'Bài 8'], ['standards', 'Chuẩn'], ['pennies', 'Pennies'], ['dilemma', 'Cắt giá']])}
        <div style="display:flex;gap:.5rem;flex-wrap:wrap">
          <button type="button" class="btn small" data-preset="rps">Mẫu 3×3</button>
          <button type="button" class="btn small quiet" data-size>Đổi 2×2 / 3×3</button>
        </div>
        <p class="why" style="margin:0;color:var(--ink-2);font-size:.8125rem"></p>
        <p class="err" hidden></p>
        <div><p class="section-title" style="margin-bottom:.5rem">Cân bằng Nash</p><ul class="eq-list"></ul></div>
        <div class="mixed-steps"></div>
        ${notice([
          'Xác suất của hàng đến từ điều kiện bàng quan của <b>cột</b>, và ngược lại (bài 8).',
          'Pennies: không ô nào là Nash thuần; giao điểm duy nhất nằm giữa hình vuông.',
          'Cắt giá: cả hai có chiến lược trội nhưng kết quả (1, 1) kém (3, 3).',
        ])}
      </div>
    </div>`;
  const q = (s) => root.querySelector(s);

  function matrixHtml() {
    const { rowBR, colBR } = bestResponses(S.A, S.B);
    const ne = new Set(nash(S.A, S.B).filter((e) => e.pure).map((e) => `${e.p.indexOf(1)},${e.q.indexOf(1)}`));
    const n = S.size;
    return `<table class="payoff"><caption class="sr-only">Ma trận payoff, hàng chọn trước dấu phẩy</caption>
      <thead><tr><th scope="col"><span class="sr-only">Hàng \\ Cột</span></th>${S.cols.slice(0, n).map((c) => `<th scope="col">Cột ${c}</th>`).join('')}</tr></thead>
      <tbody>${S.rows.slice(0, n).map((r, i) => `<tr><th scope="row">Hàng ${r}</th>${S.cols.slice(0, n).map((c, j) => `
        <td class="${ne.has(`${i},${j}`) ? 'ne' : ''}"><div class="cell">
          <input class="r${rowBR[j].includes(i) ? ' br' : ''}" type="number" step="1" value="${S.A[i][j]}" data-m="A" data-i="${i}" data-j="${j}" aria-label="Payoff hàng tại (${r}, ${c})">
          <input class="c${colBR[i].includes(j) ? ' br' : ''}" type="number" step="1" value="${S.B[i][j]}" data-m="B" data-i="${i}" data-j="${j}" aria-label="Payoff cột tại (${r}, ${c})">
        </div></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  function drawBR() {
    const svg = q('.br-plot'), lg = q('.br-legend');
    // SVGElement has no .hidden property; toggle the attribute (css: [hidden] { display: none }).
    svg.toggleAttribute('hidden', S.size !== 2); lg.hidden = S.size !== 2;
    if (S.size !== 2) return;
    const { A, B, rows, cols } = S;
    const F = frame({ H: 380, x: [0, 1], y: [0, 1], xLabel: `q = P(cột chọn ${cols[0]})`, yLabel: `p = P(hàng chọn ${rows[0]})` });
    // Row: x=1 when A0·(q,1-q) > A1·(q,1-q). Column: y=1 when B·,0 > B·,1 given p.
    const rowDiff = (y) => (A[0][0] - A[1][0]) * y + (A[0][1] - A[1][1]) * (1 - y);
    const colDiff = (x) => (B[0][0] - B[0][1]) * x + (B[1][0] - B[1][1]) * (1 - x);
    const piece = (diff) => {
      const d0 = diff(0), d1 = diff(1);
      const lvl = (d) => (d > 1e-12 ? 1 : d < -1e-12 ? 0 : null);
      if (Math.abs(d0) < 1e-12 && Math.abs(d1) < 1e-12) return { all: true };
      if (d0 * d1 < 0 || (Math.abs(d0) < 1e-12) !== (Math.abs(d1) < 1e-12)) {
        const r = d0 / (d0 - d1);
        return { pts: [[0, lvl(d0) ?? lvl(d1)], [r, lvl(d0) ?? lvl(d1)], [r, lvl(d1) ?? lvl(d0)], [1, lvl(d1) ?? lvl(d0)]] };
      }
      return { pts: [[0, lvl(d0)], [1, lvl(d0)]] };
    };
    let g = F.svg;
    const rp = piece(rowDiff), cp = piece(colDiff);
    if (rp.all) g += `<rect class="area-blue" x="${F.L}" y="${F.T}" width="${F.R - F.L}" height="${F.B - F.T}"/>`;
    else g += `<polyline class="l-blue" style="stroke-width:3" points="${rp.pts.map(([y, x]) => `${F.sx(y)},${F.sy(x)}`).join(' ')}"/>`;
    if (cp.all) g += `<rect class="area-orange" x="${F.L}" y="${F.T}" width="${F.R - F.L}" height="${F.B - F.T}"/>`;
    else g += `<polyline class="l-orange dash" points="${cp.pts.map(([x, y]) => `${F.sx(y)},${F.sy(x)}`).join(' ')}"/>`;
    for (const e of nash(A, B)) g += point(e.q[0], e.p[0], 'p-green', e.pure ? `(${rows[e.p.indexOf(1)]}, ${cols[e.q.indexOf(1)]})` : 'mixed', `p = ${prob(e.p[0])}, q = ${prob(e.q[0])}`, F.sx, F.sy, e.q[0] > 0.8 ? -70 : 8, e.p[0] > 0.9 ? 18 : -8);
    svg.querySelector('g').innerHTML = g;
  }

  function render() {
    q('.matrix').innerHTML = matrixHtml();
    q('.why').textContent = S.why || 'Ma trận tự nhập';
    const n = S.size;
    const eqs = nash(S.A, S.B);
    const fmtMix = (v, names) => v.map((x, k) => (x ? `${names[k]}: ${prob(x)}` : '')).filter(Boolean).join(', ');
    q('.eq-list').innerHTML = eqs.length ? eqs.map((e) => `<li>${e.pure
      ? `<b>Thuần</b> (${S.rows[e.p.indexOf(1)]}, ${S.cols[e.q.indexOf(1)]})`
      : `<b>Hỗn hợp</b> hàng {${fmtMix(e.p, S.rows)}}, cột {${fmtMix(e.q, S.cols)}}`} · payoff kỳ vọng (${prob(e.payoff[0])}, ${prob(e.payoff[1])})</li>`).join('')
      : '<li>Không tìm thấy (game suy biến: xem ghi chú).</li>';
    const deg = isDegenerate(S.A.slice(0, n).map((r) => r.slice(0, n)), S.B.slice(0, n).map((r) => r.slice(0, n)));
    const err = q('.err');
    err.hidden = !deg;
    err.textContent = deg ? 'Có ô hoà nhau trong best response (game suy biến): có thể có cả một đoạn cân bằng mà phép liệt kê theo support không liệt kê hết.' : '';

    const steps = q('.mixed-steps');
    if (n === 2) {
      const m = mixed2x2(S.A, S.B), A = S.A, B = S.B;
      const [r0, r1] = S.rows, [c0, c1] = S.cols;
      steps.innerHTML = `<p class="section-title" style="margin-bottom:.4rem">Các bước tìm nghiệm hỗn hợp</p><ol class="steps">
        <li>Gọi ${tex('p')} = P(hàng chọn ${r0}), ${tex('q')} = P(cột chọn ${c0}).</li>
        <li>Hàng bàng quan: ${tex(`${A[0][0]}q+${A[0][1]}(1-q)=${A[1][0]}q+${A[1][1]}(1-q)`.replace(/\+-/g, '-'))} ⇒ ${m.y == null ? 'không có nghiệm duy nhất' : tex(`q=${prob(m.y)}`)}.</li>
        <li>Cột bàng quan: ${tex(`${B[0][0]}p+${B[1][0]}(1-p)=${B[0][1]}p+${B[1][1]}(1-p)`.replace(/\+-/g, '-'))} ⇒ ${m.x == null ? 'không có nghiệm duy nhất' : tex(`p=${prob(m.x)}`)}.</li>
        <li>${m.interior ? `Cả hai nằm trong (0, 1): nghiệm hỗn hợp hợp lệ; payoff kỳ vọng hàng ${prob(m.rowPayoff)}, cột ${prob(m.colPayoff)}.` : 'Ít nhất một xác suất không nằm trong (0, 1): không có nghiệm hỗn hợp trong; chỉ còn nghiệm thuần.'}</li>
      </ol>`;
    } else steps.innerHTML = '<p class="notes-empty">3×3: nghiệm tìm bằng cách thử mọi cặp support cùng cỡ, giải điều kiện bàng quan, rồi kiểm không hành động ngoài support nào cho payoff cao hơn (chương 5, bước 4).</p>';
    root.querySelectorAll('[data-seg="preset"]').forEach((b) => b.setAttribute('aria-pressed', String(PRESETS[b.dataset.val].why === S.why)));
    drawBR();
  }

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset.m) return;
    const v = Number(t.value);
    if (!Number.isFinite(v)) return;
    S[t.dataset.m][+t.dataset.i][+t.dataset.j] = v;
    S.why = '';
    const focusKey = `[data-m="${t.dataset.m}"][data-i="${t.dataset.i}"][data-j="${t.dataset.j}"]`;
    render();
    q(focusKey)?.focus();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-seg="preset"],[data-preset],[data-size]');
    if (!b) return;
    if (b.dataset.size != null) {
      const to = S.size === 2 ? 3 : 2;
      const grow = (M) => Array.from({ length: 3 }, (_, i) => Array.from({ length: 3 }, (_, j) => M[i]?.[j] ?? 0));
      S = { ...S, size: to, A: to === 3 ? grow(S.A) : S.A.slice(0, 2).map((r) => r.slice(0, 2)), B: to === 3 ? grow(S.B) : S.B.slice(0, 2).map((r) => r.slice(0, 2)), rows: to === 3 ? [...S.rows.slice(0, 2), 'C'] : S.rows.slice(0, 2), cols: to === 3 ? [...S.cols.slice(0, 2), 'C'] : S.cols.slice(0, 2), why: '' };
    } else S = clone(PRESETS[b.dataset.val || b.dataset.preset]);
    render();
  });
  render();
  renderMath(root);
}
