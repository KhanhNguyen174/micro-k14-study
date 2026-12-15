// Shared pieces for labs: number formatting, axes, sliders, legend, "what to notice".
// Plots use a 560-unit viewBox; css/components.css scales text up on phones.
import { tex as katexTex } from '../math.js';

export const tex = katexTex;

/** Number for display: integers plain, otherwise up to d decimals without trailing zeros. */
export const f = (v, d = 2) => (v == null || !Number.isFinite(v) ? '–' : Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(d).replace(/\.?0+$/, '').replace(/^-0$/, '0'));

/** Exact-looking fraction when the value is a simple rational (den <= 64), else decimal. */
export function frac(v, d = 3) {
  if (!Number.isFinite(v)) return '–';
  for (let den = 1; den <= 64; den++) {
    const num = Math.round(v * den);
    if (Math.abs(num / den - v) < 1e-9) return den === 1 ? String(num) : `${num}/${den}`;
  }
  return f(v, d);
}

export function niceMax(v) {
  if (!(v > 0)) return 1;
  const e = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * e >= v - 1e-9) ?? 10) * e;
}
function tickStep(max) {
  const raw = max / 5, e = 10 ** Math.floor(Math.log10(raw)), n = raw / e;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * e;
}
export const ticks = (max, min = 0) => { const s = tickStep(max - min); const out = []; for (let t = Math.ceil(min / s) * s; t <= max + 1e-9; t += s) out.push(+t.toFixed(10)); return out; };

/**
 * A plot frame. Returns scale functions and the SVG for grid + axes + labels.
 * box: {W, H} in viewBox units; x/y domains [min, max].
 */
export function frame({ W = 560, H = 400, x = [0, 1], y = [0, 1], xLabel = 'x', yLabel = 'y', pad = { l: 48, r: 14, t: 16, b: 38 } }) {
  const L = pad.l, R = W - pad.r, T = pad.t, B = H - pad.b;
  const sx = (v) => L + ((v - x[0]) / (x[1] - x[0])) * (R - L);
  const sy = (v) => B - ((v - y[0]) / (y[1] - y[0])) * (B - T);
  const anchor = (t) => (Math.abs(t - x[0]) < 1e-9 ? 'start' : Math.abs(t - x[1]) < 1e-9 ? 'end' : 'middle');
  let g = '';
  for (const t of ticks(x[1], x[0])) g += `<line class="grid" x1="${sx(t)}" y1="${T}" x2="${sx(t)}" y2="${B}"/><text class="tick" x="${sx(t)}" y="${B + 16}" text-anchor="${anchor(t)}">${f(t)}</text>`;
  for (const t of ticks(y[1], y[0])) g += `<line class="grid" x1="${L}" y1="${sy(t)}" x2="${R}" y2="${sy(t)}"/>${Math.abs(t - y[0]) < 1e-9 ? '' : `<text class="tick" x="${L - 6}" y="${sy(t) + 4}" text-anchor="end">${f(t)}</text>`}`;
  g += `<line class="axis" x1="${L}" y1="${B}" x2="${R}" y2="${B}"/><line class="axis" x1="${L}" y1="${T}" x2="${L}" y2="${B}"/>`;
  g += `<text x="${R}" y="${B - 6}" text-anchor="end">${xLabel}</text><text x="${L + 6}" y="${T + 11}">${yLabel}</text>`;
  const clip = (id) => `<clipPath id="${id}"><rect x="${L}" y="${T}" width="${R - L}" height="${B - T}"/></clipPath>`;
  return { sx, sy, L, R, T, B, svg: g, clip };
}

export const polyline = (pts, cls, sx, sy) => {
  const s = pts.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ');
  return s ? `<polyline class="${cls}" points="${s}"/>` : '';
};
export const line = (x0, y0, x1, y1, cls, sx, sy) => `<line class="${cls}" x1="${sx(x0)}" y1="${sy(y0)}" x2="${sx(x1)}" y2="${sy(y1)}"/>`;
export const point = (x, y, cls, label, title, sx, sy, dx = 8, dy = -8) =>
  `<g><circle class="pt ${cls}" cx="${sx(x)}" cy="${sy(y)}" r="5.5"><title>${title}</title></circle>${label ? `<text class="lbl" x="${sx(x) + dx}" y="${sy(y) + dy}">${label}</text>` : ''}</g>`;
export const sample = (fn, a, b, n = 200) => Array.from({ length: n + 1 }, (_, k) => { const x = a + ((b - a) * k) / n; return [x, fn(x)]; });

/** Slider row. spec: {k, label, min, max, step, fmt?} */
export const slider = (id, s) => `
  <div class="ctl" data-k="${s.k}"><div class="top"><label for="${id}-${s.k}">${s.label}</label><output for="${id}-${s.k}"></output></div>
  <input id="${id}-${s.k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}"></div>`;

/** Wire sliders/checkboxes with data-k to state; calls onChange(key). */
export function bind(root, state, specs, onChange) {
  const byK = Object.fromEntries(specs.map((s) => [s.k, s]));
  const sync = () => {
    for (const el of root.querySelectorAll('.ctl[data-k]')) {
      const k = el.dataset.k, inp = el.querySelector('input'), out = el.querySelector('output');
      if (inp && document.activeElement !== inp) inp.value = state[k];
      if (out) out.textContent = (byK[k]?.fmt || f)(state[k]);
    }
    for (const c of root.querySelectorAll('input[type=checkbox][data-k]')) c.checked = !!state[c.dataset.k];
    root.querySelectorAll('[data-seg]').forEach((b) => b.setAttribute('aria-pressed', String(state[b.dataset.seg] === b.dataset.val)));
  };
  root.addEventListener('input', (e) => {
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (!k) return;
    state[k] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
    onChange(k); sync();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-seg]');
    if (!b) return;
    state[b.dataset.seg] = b.dataset.val;
    onChange(b.dataset.seg); sync();
  });
  return sync;
}

export const seg = (key, options) => `<div class="seg" role="group">${options.map(([v, label]) => `<button type="button" data-seg="${key}" data-val="${v}" aria-pressed="false">${label}</button>`).join('')}</div>`;
export const toggle = (key, label) => `<label class="toggle"><input type="checkbox" data-k="${key}"><span>${label}</span></label>`;
export const legend = (items) => `<ul class="legend">${items.map(([cls, t, dash]) => `<li><i class="${cls}" style="${dash ? 'border-top-style:dashed' : ''}"></i>${t}</li>`).join('')}</ul>`;
export const notice = (items) => `<div><p class="section-title" style="margin-bottom:.5rem">Để ý gì</p><ul class="notice">${items.map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
export const readout = (rows) => rows.map(([k, v, cls]) => `<dt>${k}</dt><dd${cls ? ` class="${cls}"` : ''}>${v}</dd>`).join('');

/** Standard two-column lab layout: plots left, panel right. */
export const shell = (plots, panel) => `<div class="lab"><div>${plots}</div><div class="panel">${panel}</div></div>`;
