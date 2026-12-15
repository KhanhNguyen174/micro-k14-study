// Helpers shared by step solvers. Steps are {title, md}; md is text with $TeX$ spans.

/** Deterministic PRNG (mulberry32) so a variant is reproducible from its seed. */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: (arr) => arr[Math.floor(next() * arr.length)] };
}

/** Number as TeX: integer, simple fraction, or decimal. */
export function n(v, d = 4) {
  if (!Number.isFinite(v)) return '\\text{–}';
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  for (let den = 2; den <= 64; den++) {
    const num = Math.round(v * den);
    if (Math.abs(num / den - v) < 1e-9) return `${num < 0 ? '-' : ''}\\tfrac{${Math.abs(num)}}{${den}}`;
  }
  return (+v.toFixed(d)).toString();
}
/** Plain-text number for answer keys and labels. */
export function nt(v, d = 4) {
  if (!Number.isFinite(v)) return '–';
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  for (let den = 2; den <= 64; den++) { const num = Math.round(v * den); if (Math.abs(num / den - v) < 1e-9) return `${num}/${den}`; }
  return (+v.toFixed(d)).toString();
}

export const step = (title, md) => ({ title, md });
export const ans = (key, label, value) => ({ key, label, value });

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Convert "text $tex$ text" into HTML with math spans (rendered later by KaTeX). */
export function mathHtml(s) {
  return String(s).split(/(\$[^$]+\$)/g).map((part) => (part.startsWith('$') && part.endsWith('$') && part.length > 1
    ? `<span class="m">${esc(part.slice(1, -1))}</span>`
    : esc(part).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'))).join('');
}
