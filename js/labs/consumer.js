// Consumer Lab: budget set, indifference curve, optimum, cap, and a finite price change
// decomposed into Hicks and Slutsky effects. All numbers come from js/models/consumer.js.
import { demand, decompose, demandCurve, icY, FORMS } from '../models/consumer.js';
import { tex, renderMath } from '../math.js';

const PRESETS = {
  cd: { form: 'cd', a: 1 / 3, b: 2 / 3, p1: 2, p2: 1, m: 120, cap: 10, capOn: false, dOn: false, p1n: 4, why: 'Bài 1: $u=x^{1/3}y^{2/3}$, $p=(2,1)$, $m=120$' },
  subs: { form: 'subs', a: 2, b: 1, p1: 3, p2: 2, m: 60, cap: 10, capOn: false, dOn: false, p1n: 5, why: 'Bài 2: $u=2x+y$, $p=(3,2)$, $m=60$' },
  comp: { form: 'comp', a: 2, b: 1, p1: 3, p2: 2, m: 60, cap: 5, capOn: false, dOn: false, p1n: 5, why: 'Bài 2: $u=\\min\\{2x,y\\}$, $p=(3,2)$, $m=60$' },
  ql: { form: 'ql', a: 1, b: 4, p1: 1, p2: 1, m: 10, cap: 4, capOn: false, dOn: false, p1n: 2, why: 'Dạng chương 1 §4: $u=x+v(y)$ với $v=b\\ln y$' },
  ex71: { form: 'cd', a: 1 / 2, b: 1 / 2, p1: 1, p2: 1, m: 24, cap: 10, capOn: false, dOn: true, p1n: 4, why: 'Chương 1 §7.1: $u=\\sqrt{xy}$, $m=24$, $p_x$: 1 → 4' },
};

const REGIME = {
  interior: 'nghiệm trong (tiếp xúc)', 'corner-x': 'góc: chỉ mua x', 'corner-y': 'góc: chỉ mua y',
  kink: 'góc gãy (kink)', cap: 'cap chặt: x = c', tie: 'hoà: mọi điểm trên ngân sách đều tối ưu',
};

const f = (v, d = 2) => (v == null || !Number.isFinite(v) ? '–' : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(d).replace(/\.?0+$/, ''));
const frac12 = (v) => { const k = Math.round(v * 12); const g = (a, b) => (b ? g(b, a % b) : a); const d = g(k, 12); return `${k / d}/${12 / d}`; };

// Axis max: round up to a fine 'nice' value so data fills the plot.
function niceMax(v) {
  const e = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * e >= v - 1e-9) ?? 10) * e;
}
function tickStep(max) {
  const raw = max / 5, e = 10 ** Math.floor(Math.log10(raw)), n = raw / e;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * e;
}
const anchor = (t, max) => (t === 0 ? 'start' : Math.abs(t - max) < 1e-9 ? 'end' : 'middle');
const ticks = (max) => { const step = tickStep(max); const out = []; for (let t = 0; t <= max + 1e-9; t += step) out.push(+t.toFixed(10)); return out; };

function controlsHtml(id) {
  return `
  <div class="panel">
    <div class="seg" role="group" aria-label="Dạng hàm lợi ích">
      ${Object.entries(FORMS).map(([k, v]) => `<button type="button" data-form="${k}" aria-pressed="false">${v.label.replace('Perfect s', 'S').replace('Perfect c', 'C')}</button>`).join('')}
    </div>
    <p class="form-tex" style="margin:0;font-size:.95rem"></p>
    <p class="why" style="margin:-.5rem 0 0;color:var(--ink-2);font-size:.8125rem"></p>
    <div class="ctl" data-k="a"><div class="top"><label for="${id}-a">a</label><output for="${id}-a"></output></div><input id="${id}-a" type="range"></div>
    <div class="ctl" data-k="b"><div class="top"><label for="${id}-b">b</label><output for="${id}-b"></output></div><input id="${id}-b" type="range" min="0.5" max="4" step="0.5"></div>
    <div class="ctl" data-k="p1"><div class="top"><label for="${id}-p1">Giá p<sub>1</sub> (hàng x)</label><output></output></div><input id="${id}-p1" type="range" min="0.5" max="10" step="0.5"></div>
    <div class="ctl" data-k="p2"><div class="top"><label for="${id}-p2">Giá p<sub>2</sub> (hàng y)</label><output></output></div><input id="${id}-p2" type="range" min="0.5" max="10" step="0.5"></div>
    <div class="ctl" data-k="m"><div class="top"><label for="${id}-m">Thu nhập m</label><output></output></div><input id="${id}-m" type="range" min="1" max="240" step="1"></div>
    <label class="toggle"><input type="checkbox" data-k="capOn"><span>Giới hạn x ≤ c (availability cap)</span></label>
    <div class="ctl" data-k="cap"><div class="top"><label for="${id}-cap">c</label><output></output></div><input id="${id}-cap" type="range" min="0" max="60" step="0.5"></div>
    <label class="toggle"><input type="checkbox" data-k="dOn"><span>Đổi giá p<sub>1</sub> → p<sub>1</sub>′ (tách Hicks / Slutsky)</span></label>
    <div class="ctl" data-k="p1n"><div class="top"><label for="${id}-p1n">p<sub>1</sub>′</label><output></output></div><input id="${id}-p1n" type="range" min="0.5" max="10" step="0.5"></div>
    <div style="display:flex;gap:.5rem;flex-wrap:wrap">
      <button type="button" class="btn small" data-preset="ex71">Ví dụ §7.1</button>
      <button type="button" class="btn small quiet" data-reset>Đặt lại</button>
    </div>
  </div>`;
}

export function mountConsumerLab(root, { idPrefix = 'cl' } = {}) {
  let S = { ...PRESETS.cd };
  root.innerHTML = `
    <div class="lab">
      <div>
        <svg class="plot main-plot" viewBox="0 0 560 400" role="img" aria-labelledby="${idPrefix}-title ${idPrefix}-desc"><title id="${idPrefix}-title">Ngân sách và đường bàng quan</title><desc id="${idPrefix}-desc"></desc><g></g></svg>
        <ul class="legend"></ul>
        <svg class="plot demand-plot" viewBox="0 0 560 190" role="img" aria-label="Đường cầu x theo p1, giữ p2 và m cố định" style="margin-top:1rem"><g></g></svg>
      </div>
      <div class="panel">
        ${controlsHtml(idPrefix)}
        <dl class="readout" aria-live="polite"></dl>
        <table class="decomp" hidden><caption class="sr-only">Tách tác động thay thế và thu nhập lên x</caption>
          <thead><tr><th scope="col">Δx</th><th scope="col">Hicks</th><th scope="col">Slutsky</th></tr></thead><tbody></tbody></table>
        <div>
          <p class="section-title" style="margin-bottom:.5rem">Để ý gì</p>
          <ul class="notice">
            <li>Bật cap rồi kéo c xuống dưới x*: điểm chọn nằm trên vạch cap và MRS ≠ p<sub>1</sub>/p<sub>2</sub> (bài 1). Đừng ép điều kiện tiếp xúc.</li>
            <li>Substitutes: chỉnh giá cho a/p<sub>1</sub> = b/p<sub>2</sub>. Khi đó mọi điểm trên ngân sách đều tối ưu, không có một điểm tiếp xúc duy nhất.</li>
            <li>Bấm “Ví dụ §7.1”: Hicks (−6, −3) và Slutsky (−4.5, −4.5) cùng cộng ra −9, nhưng chia khác nhau.</li>
          </ul>
        </div>
      </div>
    </div>`;

  const q = (s) => root.querySelector(s);
  const main = q('.main-plot g'), dplot = q('.demand-plot g');
  const inputs = Object.fromEntries([...root.querySelectorAll('.ctl')].map((c) => [c.dataset.k, c.querySelector('input')]));
  const outs = Object.fromEntries([...root.querySelectorAll('.ctl')].map((c) => [c.dataset.k, c.querySelector('output')]));
  const checks = Object.fromEntries([...root.querySelectorAll('.toggle input')].map((c) => [c.dataset.k, c]));

  function syncControls() {
    const cd = S.form === 'cd';
    Object.assign(inputs.a, cd ? { min: 1 / 12, max: 11 / 12, step: 1 / 12 } : { min: 0.5, max: 4, step: 0.5 });
    inputs.b.closest('.ctl').hidden = cd;
    inputs.a.closest('.ctl').hidden = S.form === 'ql';
    Object.assign(inputs.b, S.form === 'ql' ? { min: 1, max: 20, step: 1 } : { min: 0.5, max: 4, step: 0.5 });
    inputs.m.max = S.form === 'ql' ? 40 : 240;
    inputs.cap.max = Math.ceil(S.m / S.p1);
    for (const k of Object.keys(inputs)) inputs[k].value = S[k];
    checks.capOn.checked = S.capOn; checks.dOn.checked = S.dOn;
    inputs.cap.closest('.ctl').hidden = !S.capOn;
    inputs.p1n.closest('.ctl').hidden = !S.dOn;
    root.querySelectorAll('[data-form]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.form === S.form)));
    q('.form-tex').innerHTML = tex(FORMS[S.form].tex.replace('{a}', cd ? `{${frac12(S.a)}}` : 'a').replace('{b}', cd ? `{${frac12(S.b)}}` : 'b'));
    q('.why').innerHTML = S.why.replace(/\$([^$]+)\$/g, (_, t) => tex(t));
    outs.a.textContent = cd ? frac12(S.a) : f(S.a);
    outs.b.textContent = f(S.b); outs.p1.textContent = f(S.p1); outs.p2.textContent = f(S.p2);
    outs.m.textContent = f(S.m); outs.cap.textContent = f(S.cap); outs.p1n.textContent = f(S.p1n);
  }

  function draw() {
    const P = { form: S.form, a: S.a, b: S.b, p1: S.p1, p2: S.p2, m: S.m, cap: S.capOn ? S.cap : null };
    const A = demand(P);
    const D = S.dOn && S.p1n !== S.p1 ? decompose(P, S.p1n) : null;

    // Axes scale to what is drawn; niceMax() keeps them from jittering on every step.
    const xs = [S.m / S.p1, A.x], ys = [S.m / S.p2, A.y];
    if (D) xs.push(S.m / S.p1n, D.mS / S.p1n, D.mH / S.p1n), ys.push(D.mS / S.p2, D.mH / S.p2);
    const X = niceMax(Math.max(...xs) * 1.04), Y = niceMax(Math.max(...ys) * 1.04);
    const L = 46, R = 546, T = 14, B = 362;
    const sx = (x) => L + (x / X) * (R - L), sy = (y) => B - (y / Y) * (B - T);
    const line = (x0, y0, x1, y1, cls) => `<line class="${cls}" x1="${sx(x0)}" y1="${sy(y0)}" x2="${sx(x1)}" y2="${sy(y1)}"/>`;
    const budget = (p1, m, cls) => line(0, m / S.p2, m / p1, 0, cls);
    let g = '';
    for (const t of ticks(X)) g += `<line class="grid" x1="${sx(t)}" y1="${T}" x2="${sx(t)}" y2="${B}"/><text class="tick" x="${sx(t)}" y="${B + 16}" text-anchor="${anchor(t, X)}">${f(t)}</text>`;
    for (const t of ticks(Y)) g += `<line class="grid" x1="${L}" y1="${sy(t)}" x2="${R}" y2="${sy(t)}"/>${t ? `<text class="tick" x="${L - 6}" y="${sy(t) + 4}" text-anchor="end">${f(t)}</text>` : ''}`;
    // Feasible set (budget triangle cut by the cap)
    const cx = S.capOn ? Math.min(S.cap, S.m / S.p1) : S.m / S.p1;
    g += `<polygon class="feasible" points="${sx(0)},${sy(0)} ${sx(0)},${sy(S.m / S.p2)} ${sx(cx)},${sy((S.m - S.p1 * cx) / S.p2)} ${sx(cx)},${sy(0)}"/>`;
    g += `<line class="axis" x1="${L}" y1="${B}" x2="${R}" y2="${B}"/><line class="axis" x1="${L}" y1="${T}" x2="${L}" y2="${B}"/>`;
    g += `<text x="${R}" y="${B - 6}" text-anchor="end">x</text><text x="${L + 6}" y="${T + 10}">y</text>`;

    const ic = (u, cls) => {
      if (S.form === 'comp') {
        const kx = u / S.a, ky = u / S.b;
        return `<polyline class="${cls}" points="${sx(kx)},${sy(Y)} ${sx(kx)},${sy(ky)} ${sx(X)},${sy(ky)}"/>`;
      }
      const pts = [];
      for (let k = 1; k <= 240; k++) {
        const x = (k / 240) * X, y = icY(P, u, x);
        if (y == null || !Number.isFinite(y) || y > Y * 1.5) continue;
        pts.push(`${sx(x).toFixed(1)},${sy(Math.min(y, Y * 1.5)).toFixed(1)}`);
      }
      return pts.length > 1 ? `<polyline class="${cls}" points="${pts.join(' ')}"/>` : '';
    };
    g += `<clipPath id="${idPrefix}-clip"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath><g clip-path="url(#${idPrefix}-clip)">`;
    g += ic(A.u, 'ic');
    if (D) {
      g += ic(D.B.u, 'ic-new');
      g += budget(S.p1n, D.mS, 'comp-s') + budget(S.p1n, D.mH, 'comp-h') + budget(S.p1n, S.m, 'budget-new');
    }
    g += budget(S.p1, S.m, 'budget');
    if (S.capOn) g += line(S.cap, 0, S.cap, Y, 'cap');
    g += '</g>';
    if (S.capOn) g += `<text class="lbl" x="${sx(S.cap) + 4}" y="${T + 12}">x = c</text>`;

    const pt = (p, cls, name, dx = 8, dy = -8) =>
      `<g><circle class="pt ${cls}" cx="${sx(p.x)}" cy="${sy(p.y)}" r="5.5"><title>${name} = (${f(p.x)}, ${f(p.y)}), u = ${f(p.u)}</title></circle><text class="lbl" x="${sx(p.x) + dx}" y="${sy(p.y) + dy}">${name}</text></g>`;
    if (D) g += pt(D.S, 'pt-s', 'S') + pt(D.H, 'pt-h', 'H', 8, 16) + pt(D.B, 'pt-b', 'B', -18, -8);
    g += pt(A, 'pt-a', D ? 'A' : 'x*');
    main.innerHTML = g;
    q('.main-plot desc').textContent = `Điểm chọn x = ${f(A.x)}, y = ${f(A.y)}; ${REGIME[A.regime]}.`;

    q('.legend').innerHTML = [
      ['var(--s-blue)', 'Ngân sách'], ['var(--s-ic)', 'Đường bàng quan qua điểm chọn'],
      ...(S.capOn ? [['var(--s-orange)', 'Cap x ≤ c', '5 4']] : []),
      ...(D ? [['var(--s-orange)', 'Ngân sách giá mới'], ['var(--s-green)', 'Bù Hicks (giữ u)', '6 4'], ['var(--s-ink)', 'Bù Slutsky (giữ mua được A)', '2 4']] : []),
    ].map(([c, t, dash]) => `<li><i style="border-color:${c};${dash ? `border-top-style:dashed` : ''}"></i>${t}</li>`).join('');

    // Readout
    const mrsTxt = A.mrs == null ? 'không xác định (kink)' : A.mrs === Infinity ? '∞' : f(A.mrs, 3);
    const cmp = A.mrs == null || A.regime === 'tie' ? '' : Math.abs(A.mrs - A.priceRatio) < 1e-9 ? '<span class="ok">= p₁/p₂</span>' : `<span class="warn">${A.mrs > A.priceRatio ? '>' : '<'} p₁/p₂</span>`;
    q('.readout').innerHTML = `
      <dt>x*</dt><dd>${f(A.x, 3)}</dd><dt>y*</dt><dd>${f(A.y, 3)}</dd><dt>u*</dt><dd>${f(A.u, 3)}</dd>
      <dt>Loại nghiệm</dt><dd>${REGIME[A.regime]}</dd>
      <dt>MRS = u<sub>x</sub>/u<sub>y</sub></dt><dd>${mrsTxt} ${cmp}</dd><dt>p₁/p₂</dt><dd>${f(A.priceRatio, 3)}</dd>
      ${A.regime === 'tie' ? `<dt>Tập nghiệm</dt><dd>x ∈ [${f(A.xRange[0])}, ${f(A.xRange[1])}]</dd>` : ''}
      ${A.regime === 'cap' && S.form === 'comp' ? '<dt></dt><dd style="text-align:left;font-weight:400;color:var(--ink-2)">Leontief: mọi y ≥ a·c/b đều tối ưu; hình vẽ tiêu hết ngân sách.</dd>' : ''}`;

    const tbl = q('.decomp');
    tbl.hidden = !D;
    if (D) {
      tbl.querySelector('tbody').innerHTML = `
        <tr><td>Thay thế (substitution)</td><td>${f(D.hicks.sub, 3)}</td><td>${f(D.slutsky.sub, 3)}</td></tr>
        <tr><td>Thu nhập (income)</td><td>${f(D.hicks.inc, 3)}</td><td>${f(D.slutsky.inc, 3)}</td></tr>
        <tr><th scope="row">Tổng A → B</th><td>${f(D.total, 3)}</td><td>${f(D.total, 3)}</td></tr>
        <tr><td>Thu nhập bù</td><td>${f(D.mH, 3)}</td><td>${f(D.mS, 3)}</td></tr>`;
    }

    // Demand curve x(p1): p on the vertical axis, economics convention.
    const pMax = 10, ps = Array.from({ length: 200 }, (_, k) => 0.5 + (k / 199) * (pMax - 0.5)); // slider range
    const curve = demandCurve(P, ps);
    const DX = niceMax(Math.max(...curve.map((c) => c.x)) * 1.04);
    const l = 46, r = 546, t = 10, bt = 160;
    const ex = (x) => l + (x / DX) * (r - l), ey = (p) => bt - (p / pMax) * (bt - t);
    let h = '';
    for (const tk of ticks(DX)) h += `<line class="grid" x1="${ex(tk)}" y1="${t}" x2="${ex(tk)}" y2="${bt}"/><text class="tick" x="${ex(tk)}" y="${bt + 15}" text-anchor="${anchor(tk, DX)}">${f(tk)}</text>`;
    for (const tk of [2, 4, 6, 8, 10]) h += `<text class="tick" x="${l - 6}" y="${ey(tk) + 4}" text-anchor="end">${tk}</text>`;
    h += `<line class="axis" x1="${l}" y1="${bt}" x2="${r}" y2="${bt}"/><line class="axis" x1="${l}" y1="${t}" x2="${l}" y2="${bt}"/>`;
    h += `<text x="${r}" y="${bt - 5}" text-anchor="end">x</text><text x="${l + 6}" y="${t + 10}">p₁</text>`;
    h += `<polyline class="demand" points="${curve.map((c) => `${ex(c.x).toFixed(1)},${ey(c.p1).toFixed(1)}`).join(' ')}"/>`;
    h += `<line class="now" x1="${l}" y1="${ey(S.p1)}" x2="${ex(A.x)}" y2="${ey(S.p1)}"/><circle class="pt pt-a" cx="${ex(A.x)}" cy="${ey(S.p1)}" r="5"><title>p₁ = ${f(S.p1)}, x = ${f(A.x)}</title></circle>`;
    if (D) h += `<circle class="pt pt-b" cx="${ex(D.B.x)}" cy="${ey(S.p1n)}" r="5"><title>p₁′ = ${f(S.p1n)}, x = ${f(D.B.x)}</title></circle>`;
    h += `<text class="lbl" x="${r}" y="${t + 12}" text-anchor="end">Đường cầu x(p₁), giữ p₂ = ${f(S.p2)}, m = ${f(S.m)}</text>`;
    dplot.innerHTML = h;
  }

  const update = () => { syncControls(); draw(); };
  root.addEventListener('input', (e) => {
    const k = e.target.closest('.ctl')?.dataset.k || e.target.dataset.k;
    if (!k) return;
    S[k] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
    if (k === 'a' && S.form === 'cd') S.b = 1 - S.a;
    if (k === 'capOn' && S.capOn && S.cap > S.m / S.p1) S.cap = Math.floor(S.m / S.p1 / 2);
    update();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-form],[data-preset],[data-reset]');
    if (!b) return;
    S = { ...PRESETS[b.dataset.form || b.dataset.preset || S.form] };
    update();
  });
  update();
  renderMath(root);
}
