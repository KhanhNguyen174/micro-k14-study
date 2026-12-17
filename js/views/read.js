// Reading views: chapters and the other pack documents.
// Block HTML comes from the build (markdown-it with raw HTML disabled), so it is escaped text.
import { figureUrl } from '../loader.js';
import { progress, notes } from '../store.js';
import { LAB_SLOTS } from '../slots.js';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');


export const BANNER = `
  <aside class="banner" role="note">
    <svg aria-hidden="true"><use href="#i-alert"/></svg>
    <p><strong>Giới hạn của nguồn.</strong> Session 6 (monopoly) chưa có transcript; lịch thi Micro chưa xác nhận;
    các nhận định về phạm vi thi là lời trong các buổi quay, không phải thông báo chính thức.</p>
  </aside>`;

function blockHtml(b, page) {
  const tools = `<div class="blk-tools"><button class="icon-btn" data-note="${esc(b.id)}" aria-label="Ghi chú cho đoạn này" title="Ghi chú (n)"><svg><use href="#i-note"/></svg></button><button class="icon-btn" data-ask="${esc(b.id)}" aria-label="Hỏi Claude về đoạn này" title="Ask Claude"><svg><use href="#i-ask"/></svg></button></div>`;
  const attrs = `class="blk" data-bid="${esc(b.id)}" data-src="${esc(b.src)}" data-page="${esc(page)}"`;
  if (b.type === 'heading') {
    const tag = `h${Math.min(b.level, 4)}`;
    const inner = b.html.replace(/^<h\d[^>]*>|<\/h\d>$/g, '');
    return `<${tag} id="${esc(b.id)}" ${attrs}>${inner}</${tag}>`;
  }
  if (b.type === 'figure') {
    const alt = (b.html.match(/alt="([^"]*)"/) || [])[1] || '';
    return `<figure ${attrs.replace('class="blk"', 'class="blk fig"')}>${tools}<div class="sheet">${b.html}</div><figcaption>${alt}</figcaption></figure>`;
  }
  return `<div ${attrs}>${tools}${b.html}</div>`;
}

function blocksHtml(blocks, page) {
  // Self-check blocks are grouped into one box.
  let out = '', box = null;
  const flush = () => {
    if (!box) return;
    const head = box[0].type === 'heading' ? box.shift() : null;
    out += `<section class="box box-check" aria-label="Tự kiểm tra">
      <header><svg aria-hidden="true"><use href="#i-check"/></svg><h3>Tự kiểm tra${head ? ` · <span lang="en">${esc(head.text)}</span>` : ''}</h3></header>
      ${box.map((b) => blockHtml(b, page)).join('')}</section>`;
    box = null;
  };
  for (const b of blocks) {
    if (b.role === 'selfcheck') (box ||= []).push(b);
    else { flush(); out += blockHtml(b, page); }
  }
  flush();
  return out;
}

export function sectionsHtml(doc, page, { slots = [] } = {}) {
  return doc.sections.map((s) => {
    const head = s.title ? `<h2 id="${esc(s.id)}">${s.titleHtml}</h2>` : '';
    const lab = slots.filter((x) => x.after === s.id)
      .map((x) => `<section class="lab-embed" data-lab="${x.lab}" aria-label="${esc(x.title)}">
          <header><svg aria-hidden="true"><use href="#i-lab"/></svg><h3>${esc(x.title)}</h3></header>
          <div class="lab-mount"><p class="notes-empty">Đang tải lab…</p></div></section>`).join('');
    return `<section class="sec" data-sec="${esc(s.id)}">${head}${blocksHtml(s.blocks, page)}${lab}</section>`;
  }).join('');
}

function signalsBox(items) {
  if (!items?.length) return '';
  return `<section class="box box-signal" aria-label="Ghi nhận từ buổi giảng">
    <header><svg aria-hidden="true"><use href="#i-voice"/></svg><h2>Ghi nhận từ buổi giảng</h2><small>WEB_VIDEO_MAPPING</small></header>
    <p class="note-line">Đối chiếu website với video bài giảng (pack, kiểm ngày 15/12). Lời trong buổi quay, không phải thông báo thi chính thức.</p>
    <div lang="en">${items.map((b) => b.html).join('')}</div></section>`;
}

function correctionsBox(items) {
  if (!items?.length) return '';
  return `<details class="box box-correction" open>
    <summary><header><svg aria-hidden="true"><use href="#i-alert"/></svg><h2>Đính chính và lưu ý nguồn</h2><svg class="chev" aria-hidden="true" style="margin-left:auto"><use href="#i-right"/></svg></header></summary>
    <p class="note-line">Kiểm tra toán học của tác giả pack, không phải erratum của giảng viên.</p>
    <div lang="en">${items.map((c) => `<h4>${c.titleHtml}</h4>${c.blocks.map((b) => b.html).join('')}`).join('')}</div></details>`;
}

export function chapterView(ch, { manifest, signals, corrections }) {
  const page = `ch${ch.num}`;
  const idx = manifest.chapters.findIndex((c) => c.num === ch.num);
  const prev = manifest.chapters[idx - 1], next = manifest.chapters[idx + 1];
  const read = progress.isRead(page);
  const n = Number(ch.num);
  const [intro, ...rest] = ch.sections[0]?.id === 'intro' ? ch.sections : [null, ...ch.sections];
  const slots = LAB_SLOTS[ch.num] || [];
  return `
  <article class="page prose" data-page="${page}">
    <header class="ch-head">
      <p class="ch-meta"><span class="pill">Chương ${n}</span><span>${rest.length} mục</span><span>Nguồn: <code>${esc(ch.file)}</code></span></p>
      <h1 lang="en">${ch.titleHtml}</h1>
    </header>
    <div lang="en">${intro ? sectionsHtml({ sections: [intro] }, page) : ''}</div>
    ${signalsBox(signals.byChapter[n])}
    <div lang="en">${sectionsHtml({ sections: rest }, page, { slots })}</div>
    ${correctionsBox(corrections.byChapter[n])}
    ${manifest.exercises?.some((e) => e.num === ch.num) ? `<p class="ex-link"><a class="btn" href="#ex${ch.num}">Bài tập của giảng viên · Chương ${n}</a></p>` : ''}
    <footer class="ch-foot">
      <button class="btn read-done" data-read="${page}" aria-pressed="${read}"><svg aria-hidden="true"><use href="#i-check"/></svg>${read ? 'Đã đọc xong' : 'Đánh dấu đã đọc'}</button>
      <span style="display:flex;gap:1.5rem">
        ${prev ? `<a class="next" href="#ch${prev.num}" style="text-align:left"><small>Chương trước</small><span lang="en">${esc(prev.shortTitle)}</span></a>` : ''}
        ${next ? `<a class="next" href="#ch${next.num}"><small>Chương sau</small><span lang="en">${esc(next.shortTitle)}</span></a>` : ''}
      </span>
    </footer>
  </article>`;
}

export function docView(doc, { page, title, lede, banner = false }) {
  return `
  <article class="page prose" data-page="${page}">
    <header class="ch-head"><h1 lang="en">${title ?? doc.titleHtml}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</header>
    ${banner ? BANNER : ''}
    <div lang="en">${sectionsHtml(doc, page)}</div>
  </article>`;
}

// After insertion: set figure sources, mark blocks that already have notes.
export function hydrate(root) {
  for (const img of root.querySelectorAll('img[data-figure]')) img.src = figureUrl(img.dataset.figure);
  markNotes(root);
}

export function markNotes(root) {
  const page = root.querySelector('[data-page]')?.dataset.page;
  if (!page) return;
  const ids = new Set(notes.forPage(page).map((n) => n.blockId));
  for (const el of root.querySelectorAll('.blk[data-bid]')) el.classList.toggle('has-note', ids.has(el.dataset.bid));
}
