// Flashcards (Leitner) and the progress page with data export / import.
import { cards as cardStore, attempts, notes, progress, practiceLog, settings, snapshot, restore, profile, profiles, setProfile } from '../store.js';
import { review, isDue, summarize, ymd } from '../srs.js';
import { makeExport, parseExport, mergeData, notesMarkdown } from '../backup.js';
import { renderMath } from '../math.js';
import { hydrate, esc } from './read.js';
import { source } from '../loader.js';
import { TAGS } from './practice.js';

const BOX_NAMES = ['Mới', 'Hộp 1 · 1 ngày', 'Hộp 2 · 2 ngày', 'Hộp 3 · 4 ngày', 'Hộp 4 · 8 ngày', 'Hộp 5 · 16 ngày'];
const chLabel = (n) => `Chương ${n}`;

// ------------------------------------------------------------------ flashcards
let sess = null; // { queue: [id], total, right, wrong, revealed, filter }; `{filter}` alone = no session

export function renderCards(main, data, manifest) {
  const byId = new Map(data.cards.map((c) => [c.id, c]));
  const filter = sess?.filter || { chapter: 'all', kind: 'all' };
  const states = cardStore.all();
  const today = ymd(new Date());
  const pool = data.cards.filter((c) => (filter.chapter === 'all' || c.chapters.includes(+filter.chapter)) && (filter.kind === 'all' || c.kind === filter.kind));
  const sum = summarize(states, pool.map((c) => c.id), today);
  const chapters = [...new Set(data.cards.flatMap((c) => c.chapters))].sort((a, b) => a - b);

  const filters = `
    <div class="card-filters">
      <label>Chương <select data-f="chapter"><option value="all">Tất cả</option>${chapters.map((n) => `<option value="${n}"${String(filter.chapter) === String(n) ? ' selected' : ''}>${chLabel(n)}</option>`).join('')}</select></label>
      <label>Loại <select data-f="kind">${[['all', 'Tất cả'], ['formula', 'Công thức'], ['practice', 'Bài tự luyện']].map(([v, t]) => `<option value="${v}"${filter.kind === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>`;

  const shell = (inner) => `<article class="page wide" data-page="cards">
    <header class="ch-head prose"><h1>Thẻ ghi nhớ</h1>
    <p class="lede">Hộp Leitner 5 ngăn (lặp lại sau 1, 2, 4, 8, 16 ngày). Thẻ công thức lấy từ bảng công thức; thẻ bài tự luyện lấy từ phần Self-practice của từng chương. Tự đánh giá trung thực: nhớ nghĩa là làm được không nhìn đáp án.</p></header>
    ${filters}${inner}</article>`;

  const start = (queue) => { sess = { queue, total: queue.length, right: 0, wrong: 0, revealed: false, filter }; paint(); };

  const overview = () => `
    <section class="box"><header><h2>Hôm nay</h2></header>
      <p><strong>${sum.due}</strong> thẻ đến hạn trong ${sum.total} thẻ đang lọc.</p>
      <div class="boxes" role="img" aria-label="${sum.boxes.map((n, i) => `${BOX_NAMES[i]}: ${n}`).join('; ')}">${sum.boxes.map((n, i) => `<div class="bx"><b>${n}</b><span>${BOX_NAMES[i]}</span></div>`).join('')}</div>
      <p style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1rem">
        <button class="btn primary" data-start="due"${sum.due ? '' : ' disabled'}>Học ${sum.due} thẻ đến hạn</button>
        <button class="btn" data-start="all"${sum.total ? '' : ' disabled'}>Học cả bộ lọc (${sum.total})</button></p>
    </section>`;

  const paint = () => {
    if (!sess?.queue) { main.innerHTML = shell(overview()); return bind(); }
    if (!sess.queue.length) {
      main.innerHTML = shell(`<section class="box"><header><h2>Xong lượt này</h2></header>
        <p>${sess.right} lần nhớ, ${sess.wrong} lần chưa nhớ trên ${sess.total} thẻ trong lượt. Thẻ chưa nhớ về Hộp 1 và sẽ đến hạn lại ngày mai.</p>
        <p><button class="btn primary" data-done>Về tổng quan</button></p></section>`);
      return bind();
    }
    const c = byId.get(sess.queue[0]);
    main.innerHTML = shell(`
      <section class="box flash" aria-live="polite">
        <header><h2>Còn ${sess.queue.length} thẻ</h2><small>${c.kind === 'formula' ? 'Công thức' : 'Bài tự luyện'} · ${chLabel(c.chapters[0] ?? '')}</small></header>
        <div class="face" lang="en">${c.front}</div>
        ${sess.revealed ? `<div class="face back" lang="en">${c.back}</div>
          <div class="grade"><button class="btn" data-grade="wrong">Chưa nhớ <kbd>1</kbd></button><button class="btn primary" data-grade="right">Nhớ <kbd>2</kbd></button></div>`
          : `<div class="grade"><button class="btn primary" data-reveal>Hiện đáp án <kbd>Space</kbd></button></div>`}
        <p class="note-line"><button class="btn small quiet" data-done>Dừng</button></p>
      </section>`);
    hydrate(main); renderMath(main); bind();
    main.querySelector('[data-reveal],[data-grade="right"]')?.focus({ preventScroll: true });
  };

  const answer = (right) => {
    const id = sess.queue.shift();
    cardStore.set(id, review(cardStore.all()[id], right));
    if (right) sess.right++; else { sess.wrong++; sess.queue.push(id); } // a wrong card comes back later this session
    sess.revealed = false;
    paint();
  };

  function bind() {
    main.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.start) {
        const states2 = cardStore.all();
        start(pool.filter((c) => b.dataset.start === 'all' || isDue(states2[c.id], today)).map((c) => c.id).sort(() => Math.random() - .5));
      } else if (b.hasAttribute('data-reveal')) { sess.revealed = true; paint(); }
      else if (b.dataset.grade) answer(b.dataset.grade === 'right');
      else if (b.hasAttribute('data-done')) { sess = { filter }; paint(); }
    };
    main.onchange = (e) => {
      const f = e.target.dataset.f; if (!f) return;
      sess = { filter: { ...filter, [f]: e.target.value } };
      renderCards(main, data, manifest);
    };
  }
  window.__cardKeys?.abort?.();
  const ac = new AbortController(); window.__cardKeys = ac;
  document.addEventListener('keydown', (e) => {
    if (!sess?.queue?.length || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select')) return;
    if (!document.querySelector('[data-page="cards"]')) return ac.abort();
    if (!sess.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); sess.revealed = true; paint(); }
    else if (sess.revealed && (e.key === '1' || e.key === '2')) { e.preventDefault(); answer(e.key === '2'); }
  }, { signal: ac.signal });
  paint();
}

// ------------------------------------------------------------------ progress + data
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderProgress(main, { manifest, cards, problems, titles, toast }) {
  const read = progress.get().read;
  const log = practiceLog.all();
  const states = cardStore.all();
  const today = ymd(new Date());
  const st = settings.get();
  const countdown = st.examDate ? Math.round((new Date(`${st.examDate}T00:00:00`) - new Date(`${today}T00:00:00`)) / 864e5) : null;
  const sum = summarize(states, cards.map((c) => c.id), today);
  const noteCount = notes.all().length;
  const miss = log.filter((x) => x.grade !== 'right');
  const byTag = {};
  for (const x of miss) for (const t of x.tags) byTag[t] = (byTag[t] || 0) + 1;
  const tried = new Set(log.map((x) => x.base));
  const untried = problems.filter((p) => !tried.has(p.id));

  const rows = manifest.chapters.map((c) => {
    const n = Number(c.num);
    const cc = cards.filter((x) => x.chapters.includes(n));
    const mastered = cc.filter((x) => (states[x.id]?.box ?? 0) >= 4).length;
    const probs = log.filter((x) => x.chapter === n);
    const right = probs.filter((x) => x.grade === 'right').length;
    const nn = notes.all().filter((x) => x.page === `ch${c.num}`).length;
    const pct = cc.length ? Math.round((100 * mastered) / cc.length) : 0;
    return `<li><a href="#ch${c.num}"><span class="num">${c.num}</span><span class="t" lang="en">${esc(c.shortTitle)}</span>
      <span class="tag${read[`ch${c.num}`] ? ' ok' : ''}">${read[`ch${c.num}`] ? 'đã đọc' : 'chưa đọc'}</span>
      <span class="d">${cc.length ? `Thẻ vững (hộp 4–5): ${mastered}/${cc.length}` : 'Chưa có thẻ'}${probs.length ? ` · tự chấm ${right}/${probs.length} đúng` : ''}${nn ? ` · ${nn} ghi chú` : ''}</span></a>
      ${cc.length ? `<div class="bar" role="img" aria-label="${pct}% thẻ vững"><i style="width:${pct}%"></i></div>` : ''}</li>`;
  }).join('');

  const names = profiles();
  main.innerHTML = `<article class="page wide" data-page="progress">
    <header class="ch-head prose"><h1>Tiến độ và dữ liệu</h1>
    <p class="lede">Mọi thứ lưu trong trình duyệt này, theo tên hồ sơ. Xuất ra tệp JSON để sao lưu hoặc gửi cho nhau.</p></header>

    <div class="prog-top">
      <section class="box"><header><h2>Ngày thi</h2></header>
        ${countdown == null ? '<p>Chưa nhập ngày thi Micro (lịch thi chưa được xác nhận). Nhập khi đã có để hiện đếm ngược.</p>'
          : `<p class="big"><strong>${countdown >= 0 ? `Còn ${countdown} ngày` : `Đã qua ${-countdown} ngày`}</strong> · ${esc(st.examDate)}</p>`}
        <form class="inline" data-exam><label>Ngày thi <input type="date" name="d" value="${esc(st.examDate || '')}"></label>
          <button class="btn small">Lưu</button>${st.examDate ? '<button type="button" class="btn small quiet" data-exam-clear>Xoá</button>' : ''}</form>
      </section>

      <section class="box"><header><h2>Hôm nay</h2></header>
        <p><strong>${sum.due}</strong> thẻ đến hạn trong ${sum.total} thẻ. ${sum.due ? '<a class="btn small primary" href="#cards">Học thẻ</a>' : ''}</p>
        ${untried.length ? `<p style="margin-bottom:.4rem">Bài chưa tự chấm lần nào:</p><div class="chips" style="margin-bottom:.75rem">${untried.map((p) => `<a class="chip" href="#practice-${p.id.toLowerCase()}">Bài ${p.num}</a>`).join('')}</div>` : (problems.length ? '<p>Đã tự chấm ít nhất một lần cả 11 bài.</p>' : '')}
        ${Object.keys(byTag).length ? `<p style="margin-bottom:.4rem">Lỗi hay gặp:</p><div class="chips static">${Object.entries(byTag).sort((a, b) => b[1] - a[1]).map(([t, k]) => `<span class="chip">${esc(TAGS[t] || t)} · ${k}</span>`).join('')}</div>` : ''}
      </section>
    </div>

    <h2 class="section-title">Từng chương</h2>
    <ol class="rows cols-2 prog">${rows}</ol>

    <h2 class="section-title">Dữ liệu của bạn</h2>
    <section class="box">
      <p>Hồ sơ hiện tại: <strong>${esc(profile())}</strong> · ${noteCount} ghi chú · ${Object.keys(read).length} chương đã đọc · ${log.length} lần tự chấm · ${Object.keys(states).length} thẻ đã học · ${Object.keys(attempts.all()).length} bài làm nháp.</p>
      <form class="inline" data-profile><label>Hồ sơ <input name="p" list="profiles" value="${esc(profile())}" maxlength="24" autocomplete="off"></label>
        <datalist id="profiles">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><button class="btn small">Chuyển / tạo</button></form>
      <p class="note-line">Mỗi hồ sơ có ghi chú, thẻ và tiến độ riêng (dùng chung máy). Chuyển hồ sơ sẽ tải lại trang.</p>
      <p style="display:flex;gap:.6rem;flex-wrap:wrap">
        <button class="btn primary" data-export>Xuất JSON</button>
        <label class="btn" tabindex="0" data-import-label>Nhập JSON<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn" data-export-md${noteCount ? '' : ' disabled'}>Xuất ghi chú (Markdown)</button>
        ${source === 'enc' ? '<button class="btn quiet" data-lock>Khoá / đổi tài khoản</button>' : ''}</p>
      <p class="note-line">Nhập sẽ <em>gộp</em>: mục mới hơn thắng, mục chỉ có ở một bên được giữ nguyên. Bạn xem số lượng và xác nhận trước khi ghi. Tệp xuất chứa ghi chú và bài làm của bạn, không chứa nội dung giáo trình.</p>
    </section>
  </article>`;

  const again = { manifest, cards, problems, titles, toast };
  main.onsubmit = (e) => {
    e.preventDefault();
    if (e.target.matches('[data-exam]')) { settings.set({ examDate: e.target.d.value || undefined }); toast('Đã lưu ngày thi.'); renderProgress(main, again); }
    if (e.target.matches('[data-profile]')) {
      const to = e.target.p.value;
      if (!setProfile(to)) return toast('Tên hồ sơ cần ít nhất một chữ hoặc số.');
      location.reload();
    }
  };
  main.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-exam-clear')) { settings.set({ examDate: undefined }); renderProgress(main, again); }
    if (b.hasAttribute('data-export')) {
      const env = makeExport(snapshot(), profile());
      download(`micro-k14-${profile()}-${ymd(new Date())}.json`, JSON.stringify(env, null, 2), 'application/json');
      toast('Đã xuất tệp JSON.');
    }
    if (b.hasAttribute('data-export-md')) download(`micro-k14-ghi-chu-${ymd(new Date())}.md`, notesMarkdown(notes.all(), titles), 'text/markdown');
    if (b.hasAttribute('data-lock')) location.reload();
  };
  main.onchange = async (e) => {
    if (!e.target.matches('[data-import]')) return;
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const env = parseExport(await file.text());
      const { data, stats } = mergeData(snapshot(), env.data);
      const line = (k, t) => (stats[k] ? `${t}: +${stats[k].added} mới, ${stats[k].updated} cập nhật, ${stats[k].kept} giữ bản hiện tại` : null);
      const msg = [`Nhập từ hồ sơ "${env.profile}" (xuất ${String(env.exportedAt).slice(0, 10)}) vào hồ sơ "${profile()}":`,
        line('notes', 'Ghi chú'), line('attempts', 'Bài làm'), line('log', 'Nhật ký chấm'), line('cards', 'Thẻ'), line('progress', 'Chương đã đọc'), line('settings', 'Cài đặt'), line('highlights', 'Đoạn tô màu'),
        '', 'Gộp vào dữ liệu hiện tại?'].filter((x) => x !== null).join('\n');
      if (!confirm(msg)) return toast('Đã huỷ, không thay đổi gì.');
      if (!restore(data)) return toast('Không ghi hết được: bộ nhớ trình duyệt đầy hoặc bị chặn.');
      toast('Đã nhập và gộp dữ liệu.'); renderProgress(main, again);
    } catch (err) { toast(err.message); }
  };
}

