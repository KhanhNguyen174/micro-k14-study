// Notes: right drawer for the current page, and a page listing every note.
import { notes } from '../store.js';
import { esc } from './read.js';

const fmt = (iso) => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function quoteOf(el) {
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.blk-tools, .katex-mathml').forEach((x) => x.remove());
  // Use TeX source for math so the quote stays meaningful as plain text.
  clone.querySelectorAll('.m').forEach((m) => { m.textContent = `$${m.querySelector('annotation')?.textContent ?? m.textContent}$`; });
  return clone.textContent.replace(/\s+/g, ' ').trim().slice(0, 240);
}

function noteHtml(n, { link = false, pageTitle = '' } = {}) {
  return `<article class="note" data-id="${esc(n.id)}">
    ${n.quote ? `<blockquote lang="en">${esc(n.quote)}</blockquote>` : ''}
    <div class="body">${esc(n.body)}</div>
    <div class="meta">
      <span>${fmt(n.updatedAt)}</span>
      ${link ? `<a href="#${esc(n.page)}/${esc(n.blockId)}">${esc(pageTitle || n.page)}</a>` : `<a href="#${esc(n.page)}/${esc(n.blockId)}" data-goto="${esc(n.blockId)}">Tới đoạn</a>`}
      <button class="icon-btn" data-del="${esc(n.id)}" aria-label="Xoá ghi chú"><svg><use href="#i-trash"/></svg></button>
    </div></article>`;
}

/** Drawer content for one page. `draft` = {blockId, quote, src} when adding. */
export function drawerHtml({ page, pageTitle, draft, presentIds }) {
  const list = notes.forPage(page).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const attached = list.filter((n) => !presentIds || presentIds.has(n.blockId));
  const orphan = presentIds ? list.filter((n) => !presentIds.has(n.blockId)) : [];
  const form = draft ? `
    <form class="note-form" data-block="${esc(draft.blockId)}" data-src="${esc(draft.src || '')}">
      <blockquote lang="en">${esc(draft.quote)}</blockquote>
      <label class="sr-only" for="note-body">Nội dung ghi chú</label>
      <textarea id="note-body" name="body" placeholder="Ghi chú của bạn… (tiếng Việt hay tiếng Anh đều được)" required></textarea>
      <div class="row"><span class="hint">⌘/Ctrl + Enter để lưu</span><button type="button" class="btn small" data-cancel>Huỷ</button><button class="btn small primary">Lưu</button></div>
    </form>` : '';
  const add = !draft && presentIds ? `<button class="btn add-current" data-add-current><svg aria-hidden="true"><use href="#i-plus"/></svg>Ghi chú cho đoạn đang đọc</button>` : '';
  const empty = !attached.length && !orphan.length && !draft
    ? `<p class="notes-empty">Chưa có ghi chú cho trang này. Di chuột vào một đoạn rồi bấm biểu tượng ghi chú bên lề, hoặc nhấn <kbd>n</kbd> để ghi chú cho đoạn đang đọc.</p>` : '';
  return `
    <div class="drawer-head"><h2>Ghi chú<span class="sr-only"> · ${esc(pageTitle)}</span></h2>
      <a class="btn small quiet" href="#notes">Tất cả</a>
      <button class="icon-btn" data-close-drawer aria-label="Đóng ghi chú"><svg><use href="#i-x"/></svg></button></div>
    <div class="drawer-body">${form}${add}${empty}${attached.map((n) => noteHtml(n)).join('')}
      ${orphan.length ? `<div class="note-group"><h3>Chưa gắn (đoạn gốc đã đổi sau khi build lại)</h3>${orphan.map((n) => noteHtml(n)).join('')}</div>` : ''}
    </div>`;
}

export function notesPageHtml(titles) {
  const all = notes.all().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const byPage = new Map();
  for (const n of all) (byPage.get(n.page) || byPage.set(n.page, []).get(n.page)).push(n);
  return `<article class="page wide" data-page="notes">
    <header class="ch-head prose"><h1>Ghi chú</h1>
    <p class="lede">Ghi chú lưu trong trình duyệt này, theo từng đoạn. Xuất / nhập JSON để chuyển máy hoặc gửi nhau ở trang <a href="#progress">Tiến độ và dữ liệu</a>.</p></header>
    ${all.length ? '' : '<p class="notes-empty">Chưa có ghi chú nào.</p>'}
    <div class="notes-grid">${[...byPage].map(([page, list]) => `<section class="note-group"><h3>${esc(titles[page] || page)}</h3>${list.map((n) => noteHtml(n, { link: true, pageTitle: titles[page] })).join('')}</section>`).join('')}</div>
  </article>`;
}
