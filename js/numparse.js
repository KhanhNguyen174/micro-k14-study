// Safe numeric answer parser and grader. No eval: a small recursive-descent parser.
// Accepts: 80/3, 26.67, -5+sqrt(325), 2^3, 1.5e2, ln(100), exp(1), pi, e, comma decimals (26,67).

const FN = { sqrt: Math.sqrt, ln: Math.log, log: Math.log, exp: Math.exp, abs: Math.abs };
const CONST = { pi: Math.PI, e: Math.E };

export function parseNumber(input) {
  const s = String(input ?? '').trim().toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2') // Vietnamese decimal comma
    .replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '').replace(/√(\d+\.?\d*)/g, 'sqrt($1)').replace(/√/g, 'sqrt');
  if (!s) return null;
  let i = 0;
  const peek = () => s[i];
  const expect = (c) => { if (s[i] !== c) throw new Error(`expected ${c}`); i++; };
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const op = s[i++]; const r = term(); v = op === '+' ? v + r : v - r; } return v; }
  function term() { let v = unary(); while (peek() === '*' || peek() === '/') { const op = s[i++]; const r = unary(); v = op === '*' ? v * r : v / r; } return v; }
  function unary() { if (peek() === '-') { i++; return -unary(); } if (peek() === '+') { i++; return unary(); } return power(); }
  function power() { const b = atom(); if (peek() === '^') { i++; return b ** unary(); } return b; }
  function atom() {
    if (peek() === '(') { i++; const v = expr(); expect(')'); return v; }
    const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/);
    if (num) { i += num[0].length; return parseFloat(num[0]); }
    const id = s.slice(i).match(/^[a-z]+/);
    if (id) {
      i += id[0].length;
      if (FN[id[0]]) { expect('('); const v = expr(); expect(')'); return FN[id[0]](v); }
      if (id[0] in CONST) return CONST[id[0]];
      throw new Error(`unknown ${id[0]}`);
    }
    throw new Error('syntax');
  }
  try {
    const v = expr();
    if (i !== s.length || !Number.isFinite(v)) return null;
    return { value: v, decimals: /^-?\d+\.(\d+)$/.test(s) ? s.split('.')[1].length : null };
  } catch { return null; }
}

/**
 * Grade one answer. 'correct' if exact (rel 1e-9) or correctly rounded to the decimals typed
 * (26.67 for 80/3); 'close' within 1% (e.g. truncated 26.66); else 'wrong'.
 */
export function grade(input, truth) {
  const p = parseNumber(input);
  if (!p) return 'invalid';
  const diff = Math.abs(p.value - truth);
  if (diff <= 1e-9 * Math.max(1, Math.abs(truth))) return 'correct';
  if (p.decimals != null && diff <= 0.5 * 10 ** -p.decimals + 1e-9) return 'correct'; // properly rounded
  if (p.decimals == null && Number.isInteger(p.value) && diff < 0.5 && Math.abs(truth) >= 100) return 'close';
  if (diff <= 0.01 * Math.max(1, Math.abs(truth))) return 'close';
  return 'wrong';
}
