// Pull math spans out of Markdown before markdown-it sees them.
// markdown-it treats \( \[ \{ \, \\ as escapes and drops the backslash, and `*` / `_`
// inside TeX can become emphasis. So every span is swapped for a placeholder made of
// private-use characters that markdown-it leaves alone, then restored after rendering.
//
// Supported delimiters (both styles occur in the pack): \( \)  \[ \]  $$ $$  $ $.
// Every span records its exact source offsets so tests can check it byte for byte.

export const PH = { iOpen: '', iClose: '', dOpen: '', dClose: '' };

// Inline $...$: opening $ must be followed by a non-space, closing $ preceded by a
// non-space and not followed by a digit (pandoc rule). Must not cross a blank line.
function findDollarClose(src, from) {
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') { i++; continue; }
    if (c === '\n' && src[i + 1] === '\n') return -1;
    if (c === '$') {
      if (/\s/.test(src[i - 1])) continue;
      if (/[0-9]/.test(src[i + 1] || '')) continue;
      return i;
    }
  }
  return -1;
}

export function extractMath(src) {
  const spans = [];
  const errors = [];
  let out = '';
  let line = 0; // current input line (0-based)
  const lineMap = [0]; // lineMap[outLine] = inLine

  let i = 0;
  let inFence = false;
  while (i < src.length) {
    const c = src[i];
    const atLineStart = i === 0 || src[i - 1] === '\n';

    if (atLineStart && src.startsWith('```', i)) inFence = !inFence;
    if (c === '\n') {
      out += c; line++; lineMap.push(line); i++; continue;
    }
    if (inFence) { out += c; i++; continue; }

    // inline code span: copy verbatim
    if (c === '`') {
      const j = src.indexOf('`', i + 1);
      if (j > i && !src.slice(i, j).includes('\n\n')) {
        const chunk = src.slice(i, j + 1);
        for (const ch of chunk) { out += ch; if (ch === '\n') { line++; lineMap.push(line); } }
        i = j + 1; continue;
      }
    }

    let open = null, close = null, display = false;
    if (src.startsWith('\\(', i)) { open = '\\('; close = '\\)'; }
    else if (src.startsWith('\\[', i)) { open = '\\['; close = '\\]'; display = true; }
    else if (src.startsWith('\\$', i)) { out += '\\$'; i += 2; continue; }
    else if (src.startsWith('$$', i)) { open = '$$'; close = '$$'; display = true; }
    else if (c === '$') { open = '$'; close = '$'; }

    if (!open) { out += c; i++; continue; }

    const start = i;
    const texStart = i + open.length;
    let end;
    if (open === '$') {
      if (/\s/.test(src[texStart] || ' ')) { errors.push({ line: line + 1, msg: 'lone $ followed by space' }); out += c; i++; continue; }
      end = findDollarClose(src, texStart);
    } else {
      end = src.indexOf(close, texStart);
    }
    if (end < 0) {
      errors.push({ line: line + 1, msg: `unclosed ${open}` });
      out += c; i++; continue;
    }
    const tex = src.slice(texStart, end);
    const n = spans.length;
    spans.push({ tex, display, open, start, end: end + close.length, line: line + 1 });
    out += display ? `${PH.dOpen}${n}${PH.dClose}` : `${PH.iOpen}${n}${PH.iClose}`;
    // advance line counter over newlines swallowed by the span (no outLine created)
    for (let k = start; k < end + close.length; k++) if (src[k] === '\n') line++;
    i = end + close.length;
  }
  return { text: out, spans, lineMap, errors };
}

const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Replace placeholders in rendered HTML with spans the client renders with KaTeX.
// The TeX stays readable as text if KaTeX fails to load.
export function restoreMath(html, spans) {
  return html
    .replace(/<p>(\d+)<\/p>/g, (_, n) => `<div class="m d">${escHtml(spans[+n].tex)}</div>`)
    .replace(/(\d+)/g, (_, n) => `<span class="m d">${escHtml(spans[+n].tex)}</span>`)
    .replace(/(\d+)/g, (_, n) => `<span class="m">${escHtml(spans[+n].tex)}</span>`);
}

// Plain text with math shown as TeX (for titles in nav and search).
export function restorePlain(text, spans) {
  return text.replace(/[](\d+)[]/g, (_, n) => spans[+n].tex);
}

// Heuristic for formulas that lost their delimiters: TeX-looking text outside math.
// `text` is the placeholder text; link targets and code are stripped first.
export function lintLostMath(text, lineMap) {
  const findings = [];
  const lines = text.split('\n');
  const rules = [
    [/\\[a-zA-Z]{2,}/, 'TeX command outside math'],
    [/[A-Za-z0-9)\]}]\^[A-Za-z0-9{(]/, 'superscript outside math'],
    [/[A-Za-z]_\{/, 'subscript outside math'],
    [/[A-Za-z]/, 'letter glued to inline math'],
    [/[a-z0-9]\/\([a-z0-9]/, 'fraction-like text outside math'],
  ];
  lines.forEach((raw, k) => {
    const s = raw
      .replace(/\]\([^)]*\)/g, '](…)')
      .replace(/<[^>]+>/g, '')
      .replace(/`[^`]*`/g, '``')
      .replace(/https?:\S+/g, 'URL');
    for (const [re, msg] of rules) {
      if (re.test(s)) findings.push({ line: lineMap[k] + 1, msg, text: raw.slice(0, 160) });
    }
  });
  return findings;
}
