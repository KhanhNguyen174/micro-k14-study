// Shell: boot (unlock if needed), hash router, nav, notes drawer, theme, shortcuts.
import { needsUnlock, getJSON, source } from './loader.js';
import { showUnlock } from './unlock.js';
import { renderMath } from './math.js';
import { notes, progress, onChange, examState, profile } from './store.js';
import { initMarker, paintPage } from './marker.js';
import { chapterView, docView, hydrate, markNotes, esc, BANNER } from './views/read.js';
import { drawerHtml, notesPageHtml, quoteOf } from './views/notes.js';
import { renderPracticeList, renderProblem, renderExam, stopTimers } from './views/practice.js';
import { LABS, labById } from './labs/registry.js';
import { renderCards, renderProgress } from './views/study.js';
import { askDrawerHtml, blockText } from './ask.js';

const $ = (s) => document.querySelector(s);
const main = $('#main'), nav = $('#nav'), drawer = $('#drawer');
let M; // manifest
let current = { page: 'home', title: '' };
let draft = null;
let drawerMode = null; // 'notes' | 'ask' | null
let askCtx = null, askMode = 'explain', askProvider = null;



const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };

// ---------------- boot ----------------
async function boot() {
  if (needsUnlock()) return showUnlock($('#unlock'), start);
  start();
}

async function start() {
  try {
    M = await getJSON('manifest.json');
  } catch {
    main.innerHTML = `<div class="page"><p class="banner">Không tải được nội dung (${source}). Chạy <code>npm run build</code> rồi tải lại.</p></div>`;
    $('#app').hidden = false;
    return;
  }
  $('#app').hidden = false;
  renderNav();
  bindShell();
  route();
}

// ---------------- nav ----------------
function renderNav() {
  const read = progress.get().read;
  nav.innerHTML = `
    <div class="nav-head"><a class="brand" href="#home">Micro K14</a><small>${esc(profile())}</small></div>
    <div class="nav-group"><p class="nav-label">Chương</p><ol>
      ${M.chapters.map((c) => `<li><a class="item" href="#ch${c.num}" data-page="ch${c.num}"><span class="num">${c.num}</span><span lang="en">${esc(c.shortTitle)}</span>${read[`ch${c.num}`] ? '<span class="done" title="Đã đọc"><svg aria-label="Đã đọc"><use href="#i-check"/></svg></span>' : '<span></span>'}</a>
        <div class="sections" data-for="ch${c.num}" hidden>${c.sections.filter((s) => s.title).map((s) => `<a href="#ch${c.num}/${esc(s.id)}" data-sec="${esc(s.id)}" lang="en">${esc(s.title)}</a>`).join('')}</div></li>`).join('')}
    </ol></div>
    <div class="nav-group"><p class="nav-label">Ôn và luyện</p><ul>
      <li><a class="item plain" href="#labs" data-page="labs"><svg aria-hidden="true"><use href="#i-lab"/></svg><span>Lab tương tác</span></a></li>
      <li><a class="item plain" href="#practice" data-page="practice"><svg aria-hidden="true"><use href="#i-pencil"/></svg><span>Luyện bài</span></a></li>
      ${M.exams?.length ? '<li><a class="item plain" href="#past" data-page="past"><svg aria-hidden="true"><use href="#i-book"/></svg><span>Đề thi cũ</span></a></li>' : ''}
      <li><a class="item plain" href="#formulas" data-page="formulas"><svg aria-hidden="true"><use href="#i-sigma"/></svg><span>Bảng công thức</span></a></li>
      <li><a class="item plain" href="#guide" data-page="guide"><svg aria-hidden="true"><use href="#i-book"/></svg><span>Ôn nhanh (Study guide)</span></a></li>
      <li><a class="item plain" href="#cards" data-page="cards"><svg aria-hidden="true"><use href="#i-check"/></svg><span>Thẻ ghi nhớ</span></a></li>
      <li><a class="item plain" href="#progress" data-page="progress"><svg aria-hidden="true"><use href="#i-sigma"/></svg><span>Tiến độ và dữ liệu</span></a></li>
      <li><a class="item plain" href="#notes" data-page="notes"><svg aria-hidden="true"><use href="#i-note"/></svg><span>Ghi chú</span></a></li>
    </ul></div>
    <div class="nav-group"><p class="nav-label">Nguồn</p><ul>
      <li><a class="item plain" href="#signals" data-page="signals"><svg aria-hidden="true"><use href="#i-voice"/></svg><span>Website và video</span></a></li>
      <li><a class="item plain" href="#corrections" data-page="corrections"><svg aria-hidden="true"><use href="#i-alert"/></svg><span>Đính chính</span></a></li>
      <li><a class="item plain" href="#home" data-page="home"><svg aria-hidden="true"><use href="#i-home"/></svg><span>Trang đầu</span></a></li>
    </ul></div>`;
  updateNavCurrent();
}

function updateNavCurrent() {
  const page = current.page.startsWith('practice') || current.page === 'exam' ? 'practice' : current.page.startsWith('labs') ? 'labs' : current.page.startsWith('past') ? 'past' : current.page.replace(/^ex/, 'ch');
  nav.querySelectorAll('a.item').forEach((a) => (a.dataset.page === page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  nav.querySelectorAll('.sections').forEach((d) => (d.hidden = d.dataset.for !== page));
  const tab = page.startsWith('ch') || ['guide', 'formulas', 'signals', 'corrections', 'home'].includes(page) ? 'read' : page === 'past' ? 'practice' : page;
  document.querySelectorAll('.tabbar a').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const last = localStorage.getItem(`mk14.${profile()}.lastChapter`);
  if (last) document.querySelector('.tabbar [data-tab="read"]').href = `#${last}`;
}

// ---------------- router ----------------
async function route() {
  const raw = decodeURIComponent(location.hash.slice(1)) || 'home';
  const [page, target] = raw.split(/\/(.+)/);
  closeNav();
  stopTimers();
  draft = null; // an unsaved note belongs to the page it was started on
  askProvider = null;
  try {
    await render(page, target);
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="page prose"><h1>Không tìm thấy trang</h1>
      <p>Đường dẫn <code>#${esc(raw)}</code> không có trong trang này.</p>
      <div class="notfound-actions">
        <a class="btn primary" href="#home">Về trang đầu</a>
        <a class="btn" href="#labs">Lab tương tác</a>
        <a class="btn" href="#practice">Luyện bài</a>
        <a class="btn" href="#formulas">Bảng công thức</a>
      </div></div>`;
    current = { page, title: 'Không tìm thấy' };
  }
  paintPage(main);
  $('#crumb').innerHTML = current.title;
  document.title = `${current.plain || 'Micro K14'} · Ôn tập`;
  updateNavCurrent();
  if (!drawer.hidden) { if (drawerMode === 'notes') openDrawer(false); else closeDrawer(); }
  updateCount();
  if (target) {
    const el = document.getElementById(target) || main.querySelector(`[data-bid="${CSS.escape(target)}"]`);
    if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1700); }
  } else window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

async function render(page, target) {
  let m;
  if (page === 'home') {
    current = { page, title: '', plain: 'Micro K14' };
    main.innerHTML = homeHtml();
  } else if ((m = page.match(/^ch(\d\d)$/))) {
    const [ch, signals, corrections] = await Promise.all([getJSON(`chapters/${m[1]}.json`), getJSON('exam-signals.json'), getJSON('corrections.json')]);
    current = { page, title: `Chương ${Number(m[1])} · <span lang="en">${esc(ch.shortTitle)}</span>`, plain: `Chương ${Number(m[1])}` };
    main.innerHTML = chapterView(ch, { manifest: M, signals, corrections });
    localStorage.setItem(`mk14.${profile()}.lastChapter`, page);
    hydrate(main);
    mountLabs(main);
    observeSections(page);
  } else if ((m = page.match(/^ex(\d\d)$/))) {
    const doc = await getJSON(`exercises/${m[1]}.json`);
    const n = Number(m[1]);
    current = { page, title: `Bài tập Chương ${n}`, plain: `Bài tập Chương ${n}` };
    main.innerHTML = docView(doc, { page, title: `Chương ${n} · bài tập của giảng viên`, lede: `Đề của giảng viên kèm lời giải từng bước (bản giải thích cho người mới). Tự làm trước rồi đối chiếu. Quay lại <a href="#ch${m[1]}">Chương ${n}</a>.` });
    hydrate(main);
  } else if (page === 'past') {
    current = { page, title: 'Đề thi cũ', plain: 'Đề thi cũ' };
    main.innerHTML = pastHtml();
  } else if ((m = page.match(/^past-([a-z0-9]+-\d+)$/))) {
    const doc = await getJSON(`exams/${m[1]}.json`);
    current = { page, title: `<span lang="en">${esc(doc.title)}</span>`, plain: doc.title };
    main.innerHTML = docView(doc, { page, title: esc(doc.title), lede: 'Tự làm bấm giờ trước, rồi mới mở lời giải từng ý. Chỗ đáp án gốc sai hoặc thiếu được ghi là <strong>Key check</strong>. <a href="#past">Các đề khác</a>.' });
    hydrate(main);
  } else if (['guide', 'formulas', 'signals', 'corrections'].includes(page)) {
    const file = { guide: 'guide.json', formulas: 'formulas.json', signals: 'exam-signals.json', corrections: 'corrections.json' }[page];
    const doc = await getJSON(file);
    const meta = {
      guide: ['Ôn nhanh', 'Bản tóm tắt toàn khoá của pack (STUDY_GUIDE). Hai công thức mất dấu trong pack đã được sửa lúc build.'],
      formulas: ['Bảng công thức', 'FORMULA_SHEET của pack. Công thức chỉ đúng với giả định đi kèm: luôn kiểm góc, capacity, shutdown.'],
      signals: ['Website và video', 'So sánh website giảng viên với video bài giảng, theo pack. Mốc thời gian là lời trong buổi quay.'],
      corrections: ['Đính chính', 'Kiểm tra toán học của tác giả pack, không phải erratum của giảng viên.'],
    }[page];
    current = { page, title: meta[0], plain: meta[0] };
    main.innerHTML = docView(doc, { page, lede: meta[1], banner: page === 'signals' || page === 'guide' });
    hydrate(main);
  } else if (page === 'practice') {
    const data = await getJSON('problems.json');
    current = { page, title: 'Luyện bài', plain: 'Luyện bài' };
    renderPracticeList(main, data);
  } else if ((m = page.match(/^practice-p(\d\d)(?:~(\d+))?$/))) {
    const data = await getJSON('problems.json');
    const p = data.problems.find((x) => x.id === `P${m[1]}`);
    if (!p) throw new Error('no problem');
    current = { page, title: `Luyện bài · Bài ${p.num}${m[2] ? ' · biến thể' : ''}`, plain: `Bài ${p.num}` };
    renderProblem(main, data, p.id, m[2] ? +m[2] : null, {
      onAsk: (mode, ctx) => openAsk(ctx, mode),
      setAsk: (fn) => { askProvider = fn; },
    });
    return;
  } else if (page === 'exam') {
    const data = await getJSON('problems.json');
    current = { page, title: 'Đề thi luyện tập', plain: 'Đề thi' };
    askProvider = () => (examState.get()?.submitted
      ? null
      : { blocked: 'Đang làm đề thi — Ask Claude tạm tắt để tránh lộ gợi ý và đáp án. Nộp bài xong bạn có thể hỏi lại.' });
    renderExam(main, data);
    return;
  } else if (page === 'labs') {
    current = { page, title: 'Lab tương tác', plain: 'Lab' };
    main.innerHTML = labsHtml();
  } else if ((m = page.match(/^labs-([a-z]+)$/))) {
    const lab = LABS.find((l) => l.id === m[1] && l.load);
    if (!lab) throw new Error('no lab');
    current = { page, title: `Lab · ${lab.title}`, plain: lab.title };
    askProvider = () => ({ kind: 'block', title: `Lab · ${lab.title}`, src: `Chương ${lab.ch}`, text: `${lab.title}: ${lab.d}` });
    main.innerHTML = `<article class="page wide" data-page="${page}">
      <header class="ch-head prose"><h1>${lab.title}</h1><p class="lede">${lab.d}. Đọc kèm <a href="#ch${String(lab.ch).padStart(2, '0')}">Chương ${lab.ch}</a>.</p></header>
      <section class="lab-embed" style="margin:0" data-lab="${lab.id}"><div class="lab-mount"></div></section></article>`;
    mountLabs(main);
  } else if (page === 'cards') {
    const data = await getJSON('cards.json');
    current = { page, title: 'Thẻ ghi nhớ', plain: 'Thẻ ghi nhớ' };
    renderCards(main, data, M);
  } else if (page === 'progress') {
    const [cardData, probs] = await Promise.all([getJSON('cards.json'), getJSON('problems.json')]);
    const titles = Object.fromEntries(M.chapters.map((c) => [`ch${c.num}`, `Chương ${Number(c.num)} · ${c.shortTitle}`]));
    current = { page, title: 'Tiến độ và dữ liệu', plain: 'Tiến độ' };
    renderProgress(main, { manifest: M, cards: cardData.cards, problems: probs.problems, titles, toast });
  } else if (page === 'notes') {
    const titles = Object.fromEntries(M.chapters.map((c) => [`ch${c.num}`, `Chương ${Number(c.num)} · ${c.shortTitle}`]));
    for (const e of M.exercises || []) titles[`ex${e.num}`] = `Bài tập Chương ${Number(e.num)}`;
    for (const e of M.exams || []) titles[`past-${e.id}`] = e.title;
    Object.assign(titles, { guide: 'Ôn nhanh', formulas: 'Bảng công thức', signals: 'Website và video', corrections: 'Đính chính' });
    current = { page, title: 'Ghi chú', plain: 'Ghi chú' };
    main.innerHTML = notesPageHtml(titles);
  } else {
    throw new Error('unknown route');
  }
  renderMath(main);
  void target;
}

function homeHtml() {
  const read = progress.get().read;
  const done = M.chapters.filter((c) => read[`ch${c.num}`]).length;
  const last = localStorage.getItem(`mk14.${profile()}.lastChapter`);
  const segs = M.chapters.map((c) => `<span class="${read[`ch${c.num}`] ? 'done' : ''}" title="Chương ${Number(c.num)}"></span>`).join('');
  return `<article class="page wide" data-page="home">
    <div class="home-hero">
      <header class="ch-head prose" style="margin-bottom:0">
        <h1>Advanced Microeconomics</h1>
        <p class="lede">Ôn tập Pre-Master K14 từ pack tiếng Anh: 8 chương lý thuyết, 10 lab tương tác, 11 bài luyện có thang gợi ý.</p>
        <div class="home-actions">
          ${last ? `<a class="btn primary" href="#${last}"><svg aria-hidden="true"><use href="#i-book"/></svg>Đọc tiếp Chương ${Number(last.slice(2))}</a>` : `<a class="btn primary" href="#ch00"><svg aria-hidden="true"><use href="#i-book"/></svg>Bắt đầu từ Chương 0</a>`}
          <a class="btn" href="#practice"><svg aria-hidden="true"><use href="#i-pencil"/></svg>Luyện bài</a>
        </div>
        <div class="prog-strip" role="img" aria-label="Đã đọc ${done} trên ${M.chapters.length} chương">
          <div class="prog-strip-head"><span>Tiến độ đọc</span><span>${done}/${M.chapters.length} chương</span></div>
          <div class="prog-segs">${segs}</div>
        </div>
      </header>
      <aside class="home-moment" aria-label="Mô hình minh hoạ">
        <div class="home-moment-head"><span>Consumer Choice · Hicks &amp; Slutsky</span><a href="#labs-consumer">Mở lab</a></div>
        <svg class="mini-plot" viewBox="0 0 260 130" aria-hidden="true">
          <line x1="22" y1="10" x2="22" y2="112" stroke="var(--rule-2)" stroke-width="1"/>
          <line x1="22" y1="112" x2="248" y2="112" stroke="var(--rule-2)" stroke-width="1"/>
          <line x1="22" y1="24" x2="224" y2="112" stroke="var(--s-blue)" stroke-width="2"/>
          <line x1="22" y1="24" x2="128" y2="112" stroke="var(--s-orange)" stroke-width="2"/>
          <line x1="22" y1="42" x2="150" y2="112" stroke="var(--s-green)" stroke-width="1.5" stroke-dasharray="5 3"/>
          <path d="M 52 16 Q 92 78 210 92" stroke="var(--s-ic)" stroke-width="1.5" fill="none"/>
          <path d="M 38 30 Q 64 82 152 104" stroke="var(--s-ic)" stroke-width="1.25" fill="none" opacity=".7"/>
          <circle cx="112" cy="63" r="4" fill="var(--s-blue)"/>
          <circle cx="72" cy="65" r="4" fill="var(--s-orange)"/>
          <circle cx="88" cy="78" r="3.5" fill="var(--s-green)"/>
        </svg>
        <div class="home-stats">
          <div><b>${M.chapters.length}</b><span>chương</span></div>
          <div><b>${LABS.length}</b><span>lab</span></div>
          <div><b>11</b><span>bài luyện</span></div>
          <div><b>128</b><span>thẻ ôn</span></div>
        </div>
      </aside>
    </div>
    ${BANNER}
    <h2 class="section-title">Chương</h2>
    <ol class="rows cols-2">${M.chapters.map((c) => `<li><a href="#ch${c.num}"><span class="num">${c.num}</span><span class="t" lang="en">${esc(c.shortTitle)}</span>${read[`ch${c.num}`] ? '<span class="tag ok">đã đọc</span>' : `<span class="tag">${c.sections.filter((s) => s.title).length} mục</span>`}</a></li>`).join('')}</ol>
    <h2 class="section-title">Tài liệu khác trong pack</h2>
    <ul class="rows cols-2">
      ${M.exams?.length ? `<li><a href="#past"><span class="num"><svg><use href="#i-pencil"/></svg></span><span class="t">Đề thi cũ kèm lời giải</span><span class="tag">${M.exams.length} đề</span></a></li>` : ''}
      <li><a href="#guide"><span class="num"><svg><use href="#i-book"/></svg></span><span class="t">Ôn nhanh</span><span class="tag" lang="en">STUDY_GUIDE</span></a></li>
      <li><a href="#formulas"><span class="num"><svg><use href="#i-sigma"/></svg></span><span class="t">Bảng công thức</span><span class="tag" lang="en">FORMULA_SHEET</span></a></li>
      <li><a href="#signals"><span class="num"><svg><use href="#i-voice"/></svg></span><span class="t">Website và video</span><span class="tag" lang="en">WEB_VIDEO_MAPPING</span></a></li>
      <li><a href="#corrections"><span class="num"><svg><use href="#i-alert"/></svg></span><span class="t">Đính chính</span><span class="tag" lang="en">CORRECTIONS_AND_CAVEATS</span></a></li>
      <li><a href="#cards"><span class="num"><svg><use href="#i-check"/></svg></span><span class="t">Thẻ ghi nhớ</span><span class="tag">Leitner</span></a></li>
      <li><a href="#progress"><span class="num"><svg><use href="#i-sigma"/></svg></span><span class="t">Tiến độ và dữ liệu</span><span class="tag">xuất / nhập</span></a></li>
    </ul>
    <p class="notes-empty">Bản build ${esc(M.builtAt.slice(0, 10))} · nội dung ${source === 'enc' ? 'đã giải mã trong bộ nhớ' : 'đọc trực tiếp (chế độ phát triển)'}.</p>
  </article>`;
}

function pastHtml() {
  return `<article class="page wide" data-page="past">
    <header class="ch-head prose"><h1>Đề thi cũ</h1><p class="lede">Đề chính thức gõ lại, lời giải gập theo từng ý và đã kiểm lại phép tính. Mỗi đề 20 điểm, 120 phút.</p></header>
    <ol class="rows cols-2">${(M.exams || []).map((e, i) => `<li><a href="#past-${e.id}"><span class="num">${i + 1}</span><span class="t" lang="en">${esc(e.title)}</span><span></span><span class="d" lang="en">${e.parts.map((p) => esc(p.replace(/^Exercise \d+\.\s*/, ''))).join(' · ')}</span></a></li>`).join('')}</ol>
  </article>`;
}

function labsHtml() {
  return `<article class="page wide" data-page="labs">
    <header class="ch-head prose"><h1>Lab tương tác</h1><p class="lede">Kéo tham số, nhìn điểm tối ưu và các con số thay đổi. Mỗi lab cũng nằm ngay trong chương liên quan.</p></header>
    <ol class="rows cols-2">${[...LABS].sort((a, b) => a.ch - b.ch).map((l) => `<li>${l.load ? `<a href="#labs-${l.id}">` : '<a aria-disabled="true" style="pointer-events:none">'}<span class="num">${l.ch}</span><span class="t">${l.title}</span>${l.load ? '<span></span>' : '<span class="tag">sắp có</span>'}<span class="d">${l.d}</span></a></li>`).join('')}</ol>
  </article>`;
}

async function mountLabs(root) {
  for (const box of root.querySelectorAll('[data-lab]')) {
    const lab = labById(box.dataset.lab), el = box.querySelector('.lab-mount');
    if (!lab?.load || !el) continue;
    try {
      const mount = await lab.load();
      mount(el, { idPrefix: `${lab.id}${Math.random().toString(36).slice(2, 6)}` });
    } catch (e) {
      console.error(e);
      el.innerHTML = '<p class="banner">Không tải được lab này. Tải lại trang để thử lại.</p>';
    }
  }
}

// Highlight the section in view in the nav.
let io;
function observeSections(page) {
  io?.disconnect();
  const links = nav.querySelectorAll(`.sections[data-for="${page}"] a`);
  io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) links.forEach((a) => a.classList.toggle('here', a.dataset.sec === e.target.dataset.sec));
  }, { rootMargin: '-15% 0px -75% 0px' });
  main.querySelectorAll('section.sec[data-sec]').forEach((s) => io.observe(s));
}

// ---------------- drawer (notes & Ask Claude) ----------------
function openDrawer(focus = true) {
  const presentIds = new Set([...main.querySelectorAll('.blk[data-bid]')].map((e) => e.dataset.bid));
  drawerMode = 'notes';
  drawer.setAttribute('aria-label', 'Ghi chú');
  drawer.innerHTML = drawerHtml({ page: current.page, pageTitle: current.plain, draft, presentIds: presentIds.size ? presentIds : null });
  drawer.hidden = false;
  $('#drawer-toggle').setAttribute('aria-expanded', 'true');
  $('#ask-toggle').setAttribute('aria-expanded', 'false');
  if (focus) (drawer.querySelector('textarea') || drawer.querySelector('[data-close-drawer]')).focus();
}
function blockContext(el) {
  if (!el) return null;
  const sec = el.closest('section.sec')?.querySelector('h2')?.textContent?.trim();
  const title = sec ? `${current.plain} · ${sec}` : current.plain;
  return { kind: 'block', title, src: el.dataset.src || '', text: blockText(el) };
}
function openAsk(ctx, mode = 'explain') {
  drawerMode = 'ask';
  askCtx = ctx;
  askMode = mode;
  drawer.setAttribute('aria-label', 'Ask Claude');
  drawer.innerHTML = askDrawerHtml({ ctx: askCtx, modeId: askMode });
  drawer.hidden = false;
  $('#ask-toggle').setAttribute('aria-expanded', 'true');
  $('#drawer-toggle').setAttribute('aria-expanded', 'false');
  (drawer.querySelector('[data-ask-copy]') || drawer.querySelector('[data-close-drawer]'))?.focus();
}
function closeDrawer() {
  drawer.hidden = true; drawerMode = null; draft = null;
  $('#drawer-toggle').setAttribute('aria-expanded', 'false');
  $('#ask-toggle').setAttribute('aria-expanded', 'false');
}
function noteFor(el) {
  if (!el) return toast('Không có đoạn nào để ghi chú ở trang này.');
  draft = { blockId: el.dataset.bid, quote: quoteOf(el), src: el.dataset.src };
  openDrawer();
}
function currentBlock() {
  const top = $('.topbar').getBoundingClientRect().bottom + 8;
  return [...main.querySelectorAll('.blk[data-bid]:not(h2,h3,h4)')].find((b) => b.getBoundingClientRect().bottom > top);
}
function updateCount() {
  const n = notes.forPage(current.page).length;
  const c = $('#note-count'); c.hidden = !n; c.textContent = n;
}

// ---------------- nav sheet (narrow screens) ----------------
function openNav() { nav.classList.add('open'); $('#scrim').hidden = false; $('#nav-open').setAttribute('aria-expanded', 'true'); nav.querySelector('[aria-current]')?.focus(); }
function closeNav() { nav.classList.remove('open'); $('#scrim').hidden = true; $('#nav-open').setAttribute('aria-expanded', 'false'); }

// ---------------- theme ----------------
function setTheme(t, persist = false) {
  document.documentElement.dataset.theme = t;
  if (persist) try { localStorage.setItem('mk14.theme', t); } catch {} // only an explicit choice overrides the OS
  $('#theme-toggle use').setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon');
  $('#theme-toggle').setAttribute('aria-label', t === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối');
}

function bindShell() {
  setTheme(document.documentElement.dataset.theme);
  window.addEventListener('hashchange', route);
  initMarker({ main, prefKey: 'mk14', toast });
  $('#theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));
  $('#drawer-toggle').addEventListener('click', () => (!drawer.hidden && drawerMode === 'notes' ? closeDrawer() : openDrawer()));
  $('#ask-toggle').addEventListener('click', () => {
    if (!drawer.hidden && drawerMode === 'ask') return closeDrawer();
    if (askProvider) return openAsk(askProvider());
    const blk = currentBlock() || main.querySelector('.blk[data-bid]:not(h2,h3,h4)');
    openAsk(blk ? blockContext(blk) : null);
  });
  $('#nav-open').addEventListener('click', openNav);
  $('#scrim').addEventListener('click', closeNav);
  onChange(() => { markNotes(main); updateCount(); });

  main.addEventListener('click', (e) => {
    const nb = e.target.closest('[data-note]');
    if (nb) return noteFor(nb.closest('.blk'));
    const ab = e.target.closest('[data-ask]');
    if (ab) return openAsk(blockContext(ab.closest('.blk')));
    const rd = e.target.closest('[data-read]');
    if (rd) {
      const on = rd.getAttribute('aria-pressed') !== 'true';
      progress.setRead(rd.dataset.read, on);
      rd.setAttribute('aria-pressed', String(on));
      rd.lastChild.textContent = on ? 'Đã đọc xong' : 'Đánh dấu đã đọc';
      renderNav();
      toast(on ? 'Đã đánh dấu đọc xong chương này.' : 'Đã bỏ đánh dấu.');
    }
    const del = e.target.closest('[data-del]');
    if (del && confirm('Xoá ghi chú này?')) { notes.remove(del.dataset.del); if (current.page === 'notes') route(); }
  });

  drawer.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-drawer]')) return closeDrawer();
    const sw = e.target.closest('[data-ask-switch]');
    if (sw) {
      askMode = sw.dataset.askSwitch;
      drawer.innerHTML = askDrawerHtml({ ctx: askCtx, modeId: askMode });
      drawer.querySelector(`[data-ask-switch="${askMode}"]`)?.focus();
      return;
    }
    const cp = e.target.closest('[data-ask-copy]');
    if (cp) {
      const ta = drawer.querySelector('#ask-prompt');
      if (!ta) return;
      const done = () => {
        cp.textContent = 'Đã chép ✓';
        setTimeout(() => { if (cp.isConnected) cp.textContent = 'Copy prompt'; }, 1800);
        toast('Đã chép prompt — dán vào Claude.');
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
      return;
    }
    if (e.target.closest('[data-cancel]')) { draft = null; return openDrawer(); }
    if (e.target.closest('[data-add-current]')) return noteFor(currentBlock());
    const del = e.target.closest('[data-del]');
    if (del && confirm('Xoá ghi chú này?')) { notes.remove(del.dataset.del); openDrawer(false); }
    const go = e.target.closest('[data-goto]');
    if (go && window.matchMedia('(max-width: 767px)').matches) closeDrawer();
  });
  drawer.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    const body = form.body.value.trim();
    if (!body) return form.body.focus();
    const saved = notes.add({ page: current.page, blockId: form.dataset.block, quote: draft?.quote || '', src: form.dataset.src, body });
    if (!saved) return toast('Không lưu được: bộ nhớ trình duyệt đầy hoặc bị chặn.');
    draft = null; openDrawer(false); toast('Đã lưu ghi chú.');
  });
  drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.matches('textarea')) e.target.form.requestSubmit();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (!drawer.hidden) closeDrawer(); closeNav(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'n') { e.preventDefault(); noteFor(document.activeElement?.closest?.('.blk[data-bid]') || currentBlock()); }
    if (e.key === 'j' || e.key === 'k') {
      const heads = [...main.querySelectorAll('h2[id]')];
      const top = $('.topbar').getBoundingClientRect().bottom + 2;
      const i = heads.findIndex((h) => h.getBoundingClientRect().top > top + 4);
      const nextIdx = e.key === 'j' ? (i < 0 ? heads.length : i) : (i < 0 ? heads.length : i) - 2;
      const h = heads[Math.max(0, Math.min(heads.length - 1, nextIdx))];
      h?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Không đăng ký được offline cache.', error));
}

boot();
