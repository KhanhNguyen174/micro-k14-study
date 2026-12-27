// Highlighter pen (5 colours + eraser) and select-to-translate (Google Translate -> Vietnamese).
// Same file in the Micro and Macro sites; each site's store.js provides `highlights`.
//
// Highlights: {"page|blockId": {ranges:[{s,e,c}], sig, updatedAt}} in localStorage (per profile).
// Offsets count the text nodes of a reading block (outside .blk-tools); every formula (.m) is ONE
// unit, so KaTeX's doubled MathML/HTML text never shifts them. `sig` is a hash of the block text:
// when a rebuild changes a block, its old ranges are not painted onto the wrong words.
// An emptied `ranges` stays as a record, so importing an older backup does not bring it back.
import { highlights } from './store.js';
import { tex } from './math.js';

export const COLORS = [['y', 'vàng'], ['g', 'xanh lá'], ['b', 'xanh dương'], ['p', 'hồng'], ['o', 'cam']];
const NAME = Object.fromEntries(COLORS);
const MAX_CHARS = 4500;
const ENDPOINT = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=auto&tl=vi';
const XHTML = 'http://www.w3.org/1999/xhtml';
const NO_WRAP = /^(TABLE|THEAD|TBODY|TFOOT|TR|UL|OL|DL|DETAILS|COLGROUP)$/;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ------------------------------------------------------------------ pure helpers (tested)

/** Put [s,e) in colour c (null = erase) over sorted, non-overlapping ranges; merge same-colour neighbours. */
export function paint(ranges, s, e, c) {
  const out = [];
  for (const r of ranges || []) {
    if (!(e > s) || r.e <= s || r.s >= e) { out.push({ ...r }); continue; }
    if (r.s < s) out.push({ s: r.s, e: s, c: r.c });
    if (r.e > e) out.push({ s: e, e: r.e, c: r.c });
  }
  if (c && e > s) out.push({ s, e, c });
  out.sort((a, b) => a.s - b.s);
  const merged = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && last.c === r.c && last.e >= r.s) last.e = Math.max(last.e, r.e);
    else merged.push(r);
  }
  return merged;
}

/** FNV-1a, base 36. */
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

/** Google's gtx answer: [[["dịch","orig",...],...], null, "en", ...] */
export function parseGoogle(json) {
  const text = (Array.isArray(json?.[0]) ? json[0] : []).map((x) => (Array.isArray(x) && typeof x[0] === 'string' ? x[0] : '')).join('');
  return { text, lang: typeof json?.[2] === 'string' ? json[2] : '' };
}

const TOKEN = /\{\s*(\d+)\s*\}/g;
/** Translated text with {n} tokens -> HTML paragraphs, formulas rendered by `render(tex)`. */
export function toHtml(str, formulas, render = tex) {
  return str.split(/\n+/).map((l) => l.trim()).filter(Boolean)
    .map((line) => `<p>${esc(line).replace(TOKEN, (m0, i) => (formulas[i] ? render(formulas[i]) : m0))}</p>`).join('');
}
/** Same, as plain text with $TeX$ (for copying and for the Google Translate link). */
export const toPlain = (str, formulas) => str.replace(TOKEN, (m0, i) => (formulas[i] != null ? `$${formulas[i]}$` : m0));

// ------------------------------------------------------------------ block model

const mathTex = (el) => el.querySelector('annotation')?.textContent ?? el.textContent;
const isMath = (el) => el.classList?.contains('m') || el.classList?.contains('katex');

function units(block) {
  const list = [];
  let pos = 0;
  const walk = (node) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) { list.push({ node: ch, pos, len: ch.data.length }); pos += ch.data.length; }
      else if (ch.nodeType === 1) {
        if (ch.classList.contains('blk-tools')) continue;
        if (isMath(ch)) { list.push({ node: ch, pos, len: 1, math: true }); pos += 1; continue; }
        walk(ch);
      }
    }
  };
  walk(block);
  return { list, total: pos };
}
const signature = (list) => hash(list.map((u) => (u.math ? `$${mathTex(u.node)}$` : u.node.data)).join(''));
const keyOf = (b) => `${b.dataset.page || ''}|${b.dataset.bid}`;

/** Is any visible part of formula `m` on the selected side of the boundary (node, off)?
 *  Checked on .katex-html: the hidden MathML text comes first and would always count. */
function covers(m, node, off, isEnd) {
  const r = document.createRange();
  r.selectNodeContents(m.querySelector('.katex-html') || m);
  try { if (isEnd) r.setEnd(node, off); else r.setStart(node, off); } catch { return true; }
  return r.toString().replace(/[\u200b\s]/g, '') !== '';
}

/** Offset of a selection boundary inside `block`. A boundary inside a formula takes the whole
 *  formula when part of it is selected, none of it otherwise. */
function offsetIn(block, list, container, off, isEnd) {
  const r = document.createRange();
  r.setStart(block, 0);
  r.setEnd(container, off);
  let acc = 0;
  for (const u of list) {
    if (u.node === container) return acc + Math.min(off, u.len);
    if (u.math && u.node.contains(container)) return acc + (covers(u.node, container, off, isEnd) === isEnd ? 1 : 0);
    if (r.comparePoint(u.node, 0) === 0) acc += u.len; else return acc;
  }
  return acc;
}

function clearBlock(block) {
  for (const m of block.querySelectorAll('mark.hl')) m.replaceWith(...m.childNodes);
  for (const m of block.querySelectorAll('.hl-m')) { m.classList.remove('hl-m'); delete m.dataset.hl; }
  block.normalize();
}

function paintBlock(block, ranges) {
  clearBlock(block);
  if (!ranges?.length) return;
  for (const u of units(block).list) {
    const end = u.pos + u.len;
    const hits = ranges.filter((r) => r.s < end && r.e > u.pos);
    if (!hits.length) continue;
    if (u.math) { u.node.classList.add('hl-m'); u.node.dataset.hl = hits[0].c; continue; }
    const parent = u.node.parentNode;
    if (parent.namespaceURI !== XHTML || (NO_WRAP.test(parent.nodeName) && !u.node.data.trim())) continue;
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const r of hits) {
      const a = Math.max(0, r.s - u.pos), b = Math.min(u.len, r.e - u.pos);
      if (a > at) frag.append(u.node.data.slice(at, a));
      const mk = document.createElement('mark');
      mk.className = 'hl'; mk.dataset.c = r.c; mk.textContent = u.node.data.slice(a, b);
      frag.append(mk);
      at = b;
    }
    if (at < u.len) frag.append(u.node.data.slice(at));
    u.node.replaceWith(frag);
  }
}

/** Repaint stored highlights on every reading block under `root` (call after renderMath). */
export function paintPage(root) {
  const all = highlights.all();
  for (const b of root.querySelectorAll('.blk[data-bid]')) {
    const rec = all[keyOf(b)];
    if (!rec?.ranges?.length) { if (b.querySelector('mark.hl, .hl-m')) clearBlock(b); continue; }
    if (rec.sig !== signature(units(b).list)) continue; // block changed after a rebuild
    paintBlock(b, rec.ranges);
  }
}

// ------------------------------------------------------------------ text for translation

const outerMath = (n) => { const el = n.nodeType === 1 ? n : n.parentElement; return el?.closest('.m') || el?.closest('.katex'); };

function extract(range) {
  const r = range.cloneRange();
  const a = outerMath(r.startContainer);
  if (a) { if (covers(a, r.startContainer, r.startOffset, false)) r.setStartBefore(a); else r.setStartAfter(a); }
  const b = outerMath(r.endContainer);
  if (b) { if (covers(b, r.endContainer, r.endOffset, true)) r.setEndAfter(b); else r.setEndBefore(b); }
  if (r.collapsed) return { text: '', formulas: [] };
  const div = document.createElement('div');
  div.append(r.cloneContents());
  const formulas = [];
  for (const el of [...div.querySelectorAll('.m, .katex')].filter((x) => !x.parentElement?.closest('.m, .katex'))) {
    el.replaceWith(`{${formulas.length}}`);
    formulas.push(mathTex(el).trim());
  }
  div.querySelectorAll('.blk-tools, button, svg, img, script, style').forEach((x) => x.remove());
  div.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, tr, div, br, summary, figcaption, blockquote, pre, dt, dd').forEach((x) => x.after('\n'));
  div.querySelectorAll('td, th').forEach((x) => x.after(' '));
  const text = div.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n[\s]*/g, '\n').trim();
  return { text, formulas };
}

const cache = new Map();
async function translate(text) {
  if (cache.has(text)) return cache.get(text);
  const res = await fetch(ENDPOINT, {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `q=${encodeURIComponent(text)}`,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const out = parseGoogle(await res.json());
  if (!out.text) throw new Error('empty');
  cache.set(text, out);
  return out;
}
const googleUrl = (plain) => `https://translate.google.com/?sl=auto&tl=vi&op=translate&text=${encodeURIComponent(plain.slice(0, 1800))}`;

// ------------------------------------------------------------------ UI

const ICONS = `
  <symbol id="i-marker" viewBox="0 0 24 24"><path d="M14.5 4.5l5 5-8 8H8v-3.5l6.5-6.5zM8 14l-3.5 3.5V20H8l1.5-1.5M12.5 6.5l5 5"/></symbol>
  <symbol id="i-translate" viewBox="0 0 24 24"><path d="M4 6h9M8.5 4v2M6 6c.6 3.2 2.8 6 6 7.5M11 6c-.9 3.6-3.3 6.4-6.5 7.5M12.5 20l4-9 4 9M13.8 17.2h5.4"/></symbol>
  <symbol id="i-eraser" viewBox="0 0 24 24"><path d="M8.5 19.5h11M4.5 15l9-9.5 6 6-8 8H9z"/><path d="M9 10.5l6 6"/></symbol>
  <symbol id="i-copy" viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/></symbol>
  <symbol id="i-external" viewBox="0 0 24 24"><path d="M13.5 4.5h6v6M19.5 4.5L11 13M17.5 14v5.5h-13v-13H10"/></symbol>`;

const HINT = {
  off: 'Bôi chữ: hiện thanh nhỏ để tô màu hoặc dịch. Phím tắt khi đã bôi: <kbd>h</kbd> tô, <kbd>t</kbd> dịch.',
  pen: 'Bôi chữ là tô màu ngay. Bôi lại bằng màu khác để đổi màu.',
  erase: 'Bôi qua chỗ đã tô để xoá màu.',
  translate: 'Bôi chữ là hiện bản dịch tiếng Việt (Google Dịch).',
};

export function initMarker({ main, prefKey = 'mk14', toast = () => {} }) {
  const PREF = `${prefKey}.marker`;
  let pref = { tool: 'off', color: 'y' };
  try { pref = { ...pref, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch {}
  if (!['off', 'pen', 'erase', 'translate'].includes(pref.tool)) pref.tool = 'off';
  if (!NAME[pref.color]) pref.color = 'y';

  document.querySelector('svg defs')?.insertAdjacentHTML('beforeend', ICONS);
  const btn = document.createElement('button');
  btn.className = 'icon-btn tool-btn'; btn.id = 'tool-toggle';
  btn.setAttribute('aria-controls', 'tool-pop'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg aria-hidden="true"><use href="#i-marker"/></svg><span class="tool-dot" aria-hidden="true"></span>';
  document.querySelector('.topbar-actions')?.prepend(btn);

  const swatches = (attr) => COLORS.map(([c, t]) => `<button type="button" class="sw" ${attr}="pen" data-c="${c}" aria-label="Bút ${t}" title="Bút ${t}"></button>`).join('');
  const pop = Object.assign(document.createElement('div'), { id: 'tool-pop', className: 'tool-pop', hidden: true });
  pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Bút highlight và dịch');
  pop.innerHTML = `
    <p class="tool-h">Bút highlight</p>
    <div class="swatches" role="group" aria-label="Màu bút">${swatches('data-tool')}</div>
    <div class="tool-row">
      <button type="button" class="tool-opt" data-tool="erase"><svg aria-hidden="true"><use href="#i-eraser"/></svg>Tẩy</button>
      <button type="button" class="tool-opt" data-tool="translate"><svg aria-hidden="true"><use href="#i-translate"/></svg>Bôi để dịch</button>
      <button type="button" class="tool-opt" data-tool="off">Tắt</button>
    </div>
    <p class="tool-hint"></p>`;

  const bar = Object.assign(document.createElement('div'), { className: 'sel-bar', hidden: true });
  bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Tô màu hoặc dịch đoạn đã bôi');
  bar.innerHTML = `${swatches('data-act')}
    <button type="button" class="sel-btn" data-act="erase" aria-label="Xoá màu" title="Xoá màu"><svg aria-hidden="true"><use href="#i-eraser"/></svg></button>
    <span class="sel-sep" aria-hidden="true"></span>
    <button type="button" class="sel-btn wide" data-act="translate"><svg aria-hidden="true"><use href="#i-translate"/></svg>Dịch</button>`;

  const tr = Object.assign(document.createElement('section'), { className: 'tr-pop', hidden: true });
  tr.setAttribute('role', 'dialog'); tr.setAttribute('aria-label', 'Bản dịch tiếng Việt');
  tr.innerHTML = `
    <header><svg aria-hidden="true"><use href="#i-translate"/></svg><span>Tiếng Việt · Google Dịch</span>
      <button type="button" class="icon-btn" data-tr-close aria-label="Đóng bản dịch"><svg><use href="#i-x"/></svg></button></header>
    <div class="tr-body" lang="vi" aria-live="polite"></div>
    <footer>
      <a class="tr-link" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true"><use href="#i-external"/></svg>Mở Google Dịch</a>
      <button type="button" class="tr-copy" data-tr-copy><svg aria-hidden="true"><use href="#i-copy"/></svg>Chép</button>
    </footer>
    <p class="tr-note">Đoạn đã bôi được gửi tới Google Dịch.</p>`;
  document.body.append(pop, bar, tr);

  // ---- state shown on the page
  const sync = () => {
    const label = { off: 'đang tắt', pen: `bút ${NAME[pref.color]}`, erase: 'tẩy', translate: 'bôi để dịch' }[pref.tool];
    btn.setAttribute('aria-label', `Bút highlight và dịch (${label})`);
    btn.title = `Bút highlight và dịch: ${label}`;
    btn.dataset.tool = pref.tool; btn.dataset.c = pref.color;
    btn.querySelector('use').setAttribute('href', pref.tool === 'translate' ? '#i-translate' : pref.tool === 'erase' ? '#i-eraser' : '#i-marker');
    document.documentElement.dataset.mkTool = pref.tool;
    document.documentElement.dataset.mkColor = pref.color;
    pop.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === pref.tool && (pref.tool !== 'pen' || b.dataset.c === pref.color))));
    pop.querySelector('.tool-hint').innerHTML = HINT[pref.tool];
  };
  const save = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch {} sync(); };
  sync();

  // ---- selection
  const liveRange = () => {
    const sel = getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0);
    const anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    if (!main.contains(anc) || anc.closest('input, textarea, select, [contenteditable]')) return null;
    return r.toString().trim() ? r : null;
  };

  function applyRange(range, color) {
    const blocks = [...main.querySelectorAll('.blk[data-bid]')].filter((b) => range.intersectsNode(b));
    if (!blocks.length) { toast('Chỗ này không tô được: bút chỉ dùng cho phần bài đọc. Vẫn dịch được.'); return false; }
    const jobs = [];
    for (const b of blocks) { // measure everything before changing the DOM
      const { list, total } = units(b);
      const s = b.contains(range.startContainer) ? offsetIn(b, list, range.startContainer, range.startOffset, false) : 0;
      const e = b.contains(range.endContainer) ? offsetIn(b, list, range.endContainer, range.endOffset, true) : total;
      if (e > s) jobs.push({ b, s, e, sig: signature(list) });
    }
    const now = new Date().toISOString();
    for (const { b, s, e, sig } of jobs) {
      const key = keyOf(b), rec = highlights.get(key);
      const base = rec && rec.sig === sig ? rec.ranges : [];
      if (!color && !base.length) continue;
      const next = paint(base, s, e, color);
      if (!highlights.set(key, { ranges: next, sig, updatedAt: now })) { toast('Không lưu được: bộ nhớ trình duyệt đầy hoặc bị chặn.'); return false; }
      paintBlock(b, next);
    }
    return true;
  }

  // ---- floating pieces
  const topLimit = () => (document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0) + 6;
  function place(el, range, prefer) {
    el.hidden = false;
    const rects = [...range.getClientRects()].filter((x) => x.width || x.height);
    const first = rects[0] || range.getBoundingClientRect(), last = rects[rects.length - 1] || first;
    const w = el.offsetWidth, h = el.offsetHeight, vw = document.documentElement.clientWidth;
    const box = range.getBoundingClientRect();
    let left = Math.max(8, Math.min(vw - w - 8, box.left + box.width / 2 - w / 2));
    let y = prefer === 'above' ? first.top - h - 8 : last.bottom + 8;
    if (prefer === 'above' && y < topLimit()) y = last.bottom + 8;
    if (prefer !== 'above' && y + h > innerHeight - 8 && first.top - h - 8 > topLimit()) y = first.top - h - 8;
    y = Math.max(topLimit(), Math.min(innerHeight - h - 8, y));
    if (!Number.isFinite(left)) left = 8;
    el.style.left = `${left + scrollX}px`; el.style.top = `${y + scrollY}px`;
  }
  let barRange = null;
  const hideBar = () => { bar.hidden = true; barRange = null; };
  const showBar = (range, kind) => { barRange = range.cloneRange(); place(bar, range, kind === 'touch' ? 'below' : 'above'); };
  const closePop = () => { pop.hidden = true; popRange = null; btn.setAttribute('aria-expanded', 'false'); };
  let trSeq = 0, trPlain = '';
  const closeTr = () => { tr.hidden = true; trSeq++; };

  function openTranslate(sel) {
    const range = sel.cloneRange();
    let { text, formulas } = extract(range);
    if (!text) return;
    const cut = text.length > MAX_CHARS;
    if (cut) text = text.slice(0, MAX_CHARS);
    const body = tr.querySelector('.tr-body');
    tr.querySelector('.tr-link').href = googleUrl(toPlain(text, formulas));
    body.innerHTML = '<p class="tr-wait">Đang dịch…</p>';
    trPlain = '';
    const show = () => { if (matchMedia('(max-width: 767px)').matches) tr.hidden = false; else place(tr, range, 'below'); };
    show();
    const seq = ++trSeq;
    translate(text).then((out) => {
      if (seq !== trSeq) return;
      trPlain = toPlain(out.text, formulas);
      body.innerHTML = (out.lang === 'vi' ? '<p class="tr-wait">Đoạn này vốn là tiếng Việt.</p>' : '')
        + toHtml(out.text, formulas) + (cut ? `<p class="tr-wait">Chỉ dịch ${MAX_CHARS.toLocaleString('vi-VN')} ký tự đầu.</p>` : '');
      show();
    }, () => {
      if (seq !== trSeq) return;
      body.innerHTML = '<p class="tr-wait">Không dịch được (có thể đang mất mạng). Bấm “Mở Google Dịch” để dịch trên trang của Google.</p>';
      show();
    });
  }

  function selEnd(kind) {
    const r = liveRange();
    if (!r) return;
    if ((pref.tool === 'pen' || pref.tool === 'erase') && kind !== 'touch') {
      if (applyRange(r, pref.tool === 'pen' ? pref.color : null)) getSelection().removeAllRanges();
      hideBar();
    } else if (pref.tool === 'translate') { hideBar(); openTranslate(r); }
    else showBar(r, kind);
  }

  // ---- events
  const OURS = '.sel-bar, .tr-pop, .tool-pop, #tool-toggle';
  let lastPointer = 'mouse', selTimer = 0, barPress = false, popRange = null;
  bar.addEventListener('pointerdown', () => { barPress = true; });
  bar.addEventListener('pointercancel', () => { barPress = false; });
  btn.addEventListener('pointerdown', () => { if (pop.hidden) popRange = liveRange()?.cloneRange() || null; });
  for (const el of [btn, pop, bar]) for (const t of ['pointerdown', 'mousedown']) el.addEventListener(t, (e) => e.preventDefault()); // keep the selection
  document.addEventListener('pointerdown', (e) => {
    lastPointer = e.pointerType || 'mouse';
    if (e.target.closest?.(OURS)) return;
    hideBar(); closePop(); closeTr();
  }, true);
  // Chrome ends a triple-click selection at the first KaTeX formula: take the whole block instead.
  let tripleIn = null;
  document.addEventListener('mousedown', (e) => {
    tripleIn = e.detail >= 3 ? e.target.closest?.('.blk[data-bid]') : null;
  });
  document.addEventListener('pointerup', (e) => {
    if (e.target.closest?.(`${OURS}, .topbar, .drawer, .nav`)) return;
    const kind = e.pointerType || 'mouse';
    setTimeout(() => {
      if (tripleIn && liveRange()) {
        const body = tripleIn.querySelector(':scope > p, :scope > li') || tripleIn;
        const r = document.createRange(); r.selectNodeContents(body);
        getSelection().removeAllRanges(); getSelection().addRange(r);
      }
      tripleIn = null;
      selEnd(kind);
    }, 0);
  });
  document.addEventListener('keyup', (e) => { if (e.key === 'Shift' || (e.shiftKey && e.key.startsWith('Arrow'))) selEnd('key'); });
  document.addEventListener('selectionchange', () => {
    if (!liveRange()) { if (!barPress && !bar.contains(document.activeElement)) bar.hidden = true; return; }
    if (lastPointer === 'touch') { clearTimeout(selTimer); selTimer = setTimeout(() => selEnd('touch'), 650); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { hideBar(); closeTr(); if (!pop.hidden) { closePop(); btn.focus(); } return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key !== 'h' && e.key !== 't') return;
    const r = liveRange();
    if (!r) return;
    e.preventDefault(); e.stopPropagation();
    hideBar();
    if (e.key === 't') openTranslate(r);
    else if (applyRange(r, pref.color)) getSelection().removeAllRanges();
  }, true);
  window.addEventListener('hashchange', () => { hideBar(); closePop(); closeTr(); });

  btn.addEventListener('click', () => {
    if (!pop.hidden) return closePop();
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    const b = btn.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, w = pop.offsetWidth;
    pop.style.top = `${b.bottom + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(vw - w - 8, b.right - w))}px`;
    (pop.querySelector('[aria-pressed="true"]') || pop.querySelector('button'))?.focus({ preventScroll: true });
  });
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tool]');
    if (!b) return;
    pref.tool = b.dataset.tool;
    if (b.dataset.c) pref.color = b.dataset.c;
    save();
    const r = liveRange() || popRange; // something already selected: act on it at once
    if (r && pref.tool !== 'off') {
      if (pref.tool === 'translate') openTranslate(r);
      else if (applyRange(r, pref.tool === 'pen' ? pref.color : null)) getSelection().removeAllRanges();
    }
    toast({ off: 'Đã tắt bút. Bôi chữ sẽ hiện thanh nhỏ để tô hoặc dịch.', pen: `Bút ${NAME[pref.color]}: bôi chữ để tô.`, erase: 'Tẩy: bôi qua chỗ đã tô để xoá.', translate: 'Bôi để dịch: bôi chữ để xem tiếng Việt.' }[pref.tool]);
    closePop();
  });
  bar.addEventListener('click', (e) => {
    barPress = false;
    const b = e.target.closest('[data-act]');
    if (!b || !barRange) return;
    const r = barRange;
    hideBar();
    if (b.dataset.act === 'translate') return openTranslate(r);
    if (b.dataset.c) { pref.color = b.dataset.c; save(); }
    if (applyRange(r, b.dataset.act === 'pen' ? b.dataset.c : null)) getSelection().removeAllRanges();
  });
  document.addEventListener('pointerup', () => { setTimeout(() => { barPress = false; }, 400); });
  tr.addEventListener('click', (e) => {
    if (e.target.closest('[data-tr-close]')) return closeTr();
    if (e.target.closest('[data-tr-copy]') && trPlain) {
      navigator.clipboard?.writeText(trPlain).then(() => toast('Đã chép bản dịch.'), () => toast('Không chép được.'));
    }
  });
}
