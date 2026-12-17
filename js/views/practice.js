// Practice: problem list (with error log and exam setup), one problem (original or numeric
// variant), and exam mode. Ladder: editorial hints -> steps -> answer. Numbers graded by numparse.
import { attempts, practiceLog, examState } from '../store.js';
import { esc } from './read.js';
import { solveProblem, variant, PROBLEM_SOLVER } from '../solvers/index.js';
import { mathHtml } from '../solvers/util.js';
import { grade } from '../numparse.js';
import { renderMath } from '../math.js';
import { modesFor, htmlToText } from '../ask.js';

const LEVEL = { 1: 'L1 Basic', 2: 'L2 Syllabus', 3: 'L3 Exam' };
export const TAGS = {
  sign: 'Sai dấu', 'boundary-corner': 'Quên góc / biên', 'sunk-vs-avoidable': 'Nhầm chi phí chìm / tránh được', 'forgot-SOC': 'Quên điều kiện bậc hai',
  normalization: 'Chuẩn hoá giá', algebra: 'Đại số', interpretation: 'Diễn giải', 'wrong-model': 'Sai mô hình',
};
const GRADES = { right: 'Đúng', close: 'Gần đúng', wrong: 'Sai' };
const MARK = { correct: ['✓', 'ok', 'đúng'], close: ['≈', 'close', 'gần đúng'], wrong: ['✗', 'bad', 'sai'], invalid: ['?', 'bad', 'không đọc được số'] };
const pad2 = (n) => String(n).padStart(2, '0');
const route = (id, seed) => `#practice-${id.toLowerCase()}${seed ? `~${seed}` : ''}`;
const newSeed = () => 1 + Math.floor(Math.random() * 99999);
let timer = null;
export const stopTimers = () => { clearInterval(timer); timer = null; };

/** Tiny Markdown for generated variant statements: paragraphs, numbered lists, pipe tables. */
function mdLite(md) {
  return md.split(/\n\n+/).map((blk) => {
    const lines = blk.split('\n');
    if (lines[0].startsWith('|')) {
      const rows = lines.filter((l) => !/^\|[-\s|]+\|$/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
      return `<table><thead><tr>${rows[0].map((c) => `<th>${mathHtml(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${mathHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    if (lines.every((l) => /^\d+\.\s/.test(l))) return `<ol>${lines.map((l) => `<li>${mathHtml(l.replace(/^\d+\.\s/, ''))}</li>`).join('')}</ol>`;
    return `<p>${mathHtml(blk)}</p>`;
  }).join('');
}

/** Everything the page needs for one problem, original (seed = null) or variant. */
function model(data, id, seed) {
  const p = data.problems.find((x) => x.id === id);
  if (!p) return null;
  if (seed && PROBLEM_SOLVER[id]) {
    const v = variant(id, seed);
    return { p, key: v.id, seed, statement: mdLite(v.statement), stepRungs: v.steps.map((s) => ({ title: s.title, html: mathHtml(s.md), note: 'solver', lang: 'vi' })), answers: v.answers, answerHtml: '', solverSteps: null };
  }
  const s = solveProblem(id);
  return {
    p, key: p.id, seed: null,
    statement: p.statement.map((b) => b.html).join(''),
    stepRungs: p.solution.map((b, k) => ({ title: `bước ${k + 1}/${p.solution.length}`, html: b.html, note: 'pack', lang: 'en' })),
    answers: s?.answers || [], answerHtml: p.answer || '', solverSteps: s?.steps || null,
  };
}

const answersTable = (answers) => `<table class="decomp"><tbody>${answers.map((a) => `<tr><td>${esc(a.label)}</td><td>${esc(fmt(a.value))}</td></tr>`).join('')}</tbody></table>`;
function fmt(v) {
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  for (let d = 2; d <= 64; d++) { const k = Math.round(v * d); if (Math.abs(k / d - v) < 1e-9) return `${k}/${d} ≈ ${(+v.toFixed(4))}`; }
  return String(+v.toFixed(4));
}

const idp = (key) => key.replace(/[^\w-]/g, '_');
function numericHtml(m, saved = {}, { reveal = true } = {}) {
  const px = idp(m.key);
  if (!m.answers.length) return '';
  return `<section class="numeric" aria-label="Trả lời bằng số">
    <h2 class="section-title">Trả lời bằng số <small style="font-weight:400;color:var(--ink-3)">nhận 80/3, 26.67, -5+sqrt(325), 26,67</small></h2>
    <div class="num-grid">${m.answers.map((a) => `
      <label class="num-row"><span>${esc(a.label)}</span>
        <input type="text" inputmode="decimal" autocomplete="off" data-ans="${a.key}" value="${esc(saved[a.key] || '')}" aria-describedby="m-${px}-${a.key}">
        <output id="m-${px}-${a.key}" class="mark" aria-live="polite"></output></label>`).join('')}</div>
    ${reveal ? '<button type="button" class="btn small" data-check>Kiểm đáp số</button> <span class="num-summary"></span>' : ''}
  </section>`;
}

function checkNumbers(root, m) {
  let ok = 0, close = 0, filled = 0;
  for (const a of m.answers) {
    const inp = root.querySelector(`[data-ans="${a.key}"]`), out = root.querySelector(`#m-${idp(m.key)}-${a.key}`);
    if (!inp || !out) continue;
    if (!inp.value.trim()) { out.textContent = ''; out.className = 'mark'; continue; }
    filled++;
    const g = grade(inp.value, a.value);
    const [sym, cls, word] = MARK[g];
    out.textContent = sym; out.className = `mark ${cls}`; out.title = word;
    if (g === 'correct') ok++; else if (g === 'close') close++;
  }
  return { ok, close, filled, total: m.answers.length };
}

function selfGradeHtml(key) {
  return `<section class="selfgrade" data-key="${esc(key)}" aria-label="Tự chấm">
    <h2 class="section-title">Tự chấm</h2>
    <div class="seg three" role="group" aria-label="Kết quả">${Object.entries(GRADES).map(([k, t]) => `<button type="button" data-grade="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
    <p class="notes-empty" style="margin:.6rem 0 .4rem">Nếu chưa đúng, lỗi nằm ở đâu? (chọn nhiều)</p>
    <div class="chips">${Object.entries(TAGS).map(([k, t]) => `<button type="button" class="chip" data-tag="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
    <p style="margin:.75rem 0 0"><button type="button" class="btn small primary" data-log disabled>Lưu vào nhật ký</button> <span class="log-msg notes-empty"></span></p>
  </section>`;
}

function bindSelfGrade(root, { key, base, chapter }) {
  const box = root.querySelector(`.selfgrade[data-key="${CSS.escape(key)}"]`);
  if (!box) return;
  let g = null; const tags = new Set();
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-grade],[data-tag],[data-log]');
    if (!b) return;
    if (b.dataset.grade) { g = b.dataset.grade; box.querySelectorAll('[data-grade]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }
    if (b.dataset.tag) { tags.has(b.dataset.tag) ? tags.delete(b.dataset.tag) : tags.add(b.dataset.tag); b.setAttribute('aria-pressed', String(tags.has(b.dataset.tag))); }
    if (b.hasAttribute('data-log')) {
      const ok = practiceLog.add({ id: key, base, chapter, grade: g, tags: [...tags] });
      box.querySelector('.log-msg').textContent = ok ? `Đã lưu: ${GRADES[g]}${tags.size ? `, ${[...tags].map((t) => TAGS[t]).join(', ')}` : ''}.` : 'Không lưu được (bộ nhớ trình duyệt).';
    }
    box.querySelector('[data-log]').disabled = !g;
  });
}

// ---------------------------------------------------------------- list
function logSummary(data) {
  const log = practiceLog.all();
  if (!log.length) return '<p class="notes-empty">Chưa có lần tự chấm nào. Làm một bài rồi bấm “Lưu vào nhật ký” để theo dõi lỗi theo thẻ và theo chương.</p>';
  const misses = log.filter((x) => x.grade !== 'right');
  const byTag = {}, byCh = {};
  for (const x of misses) { for (const t of x.tags) byTag[t] = (byTag[t] || 0) + 1; if (x.chapter != null) byCh[x.chapter] = (byCh[x.chapter] || 0) + 1; }
  const worst = Object.entries(byCh).sort((a, b) => b[1] - a[1])[0];
  const right = log.length - misses.length;
  void data;
  return `<p class="notes-empty" style="margin:0 0 .6rem">${log.length} lần tự chấm: ${right} đúng, ${misses.length} chưa đúng.</p>
    ${Object.keys(byTag).length ? `<div class="chips static">${Object.entries(byTag).sort((a, b) => b[1] - a[1]).map(([t, k]) => `<span class="chip">${TAGS[t]} · ${k}</span>`).join('')}</div>` : ''}
    ${worst ? `<p style="margin:.75rem 0 0">Chương nhiều lỗi nhất: <a href="#ch${pad2(worst[0])}">Chương ${worst[0]}</a> (${worst[1]} lần). Nên ôn lại trước.</p>` : ''}`;
}

export function renderPracticeList(main, data) {
  const chapters = [...new Set(data.problems.map((p) => p.chapter).filter((c) => c != null))].sort((a, b) => a - b);
  main.innerHTML = `<article class="page wide" data-page="practice">
    <header class="ch-head prose"><h1>Luyện bài</h1>
    <p class="lede">11 bài từ <code>PRACTICE_AND_SOLUTIONS.md</code>, đủ thang gợi ý. Mỗi bài có thể sinh biến thể số mới; đáp án của biến thể do solver tính lại.</p></header>
    <ol class="rows cols-2">${data.problems.map((p) => {
      const a = attempts.get(p.id);
      const tag = a.opened?.answer ? '<span class="tag ok">đã xem đáp án</span>' : a.text ? '<span class="tag">đang làm</span>' : '<span class="tag"></span>';
      return `<li><a href="${route(p.id)}"><span class="num">${p.num}</span><span class="t" lang="en">${p.titleHtml}</span>${tag}
        <span class="d">${p.chapter != null ? `Chương ${p.chapter}` : ''}${p.level ? ` · ${LEVEL[p.level]} (biên tập)` : ''}</span></a></li>`;
    }).join('')}</ol>
    <section class="box box-check" aria-label="Nhật ký lỗi"><header><h2>Nhật ký lỗi</h2></header>${logSummary(data)}</section>
    <section class="exam-setup" aria-label="Chế độ đề thi">
      <h2 class="section-title">Chế độ đề thi</h2>
      <p class="notes-empty" style="margin:0 0 .75rem">Ẩn gợi ý, tính giờ, chấm sau khi nộp.</p>
      <form class="exam-form">
        <fieldset><legend class="notes-empty">Chương</legend>
          <div class="chips">${chapters.map((c) => `<label class="chip"><input type="checkbox" name="ch" value="${c}" checked> Chương ${c}</label>`).join('')}</div></fieldset>
        <div class="exam-row">
          <label class="field"><span>Số bài</span><input type="number" name="n" min="1" max="11" value="3"></label>
          <label class="field"><span>Thời gian (phút)</span><input type="number" name="min" min="5" max="240" value="45"></label>
          <label class="toggle"><input type="checkbox" name="variants" checked><span>Dùng biến thể số (đề mới mỗi lần)</span></label>
        </div>
        <button class="btn primary">Bắt đầu</button>
        ${examState.get() && !examState.get().submitted ? ' <a class="btn" href="#exam">Tiếp tục đề đang làm</a>' : ''}
      </form>
    </section>
  </article>`;
  main.querySelector('.exam-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, chs = [...f.querySelectorAll('[name=ch]:checked')].map((x) => +x.value);
    const pool = data.problems.filter((p) => chs.includes(p.chapter)).map((p) => p.id);
    if (!pool.length) return alert('Chọn ít nhất một chương.');
    const n = Math.max(1, Math.min(pool.length, +f.n.value || 3));
    const pick = [...pool].sort(() => Math.random() - 0.5).slice(0, n).sort();
    examState.set({ startedAt: Date.now(), minutes: Math.max(5, +f.min.value || 45), items: pick.map((id) => ({ id, seed: f.variants.checked ? newSeed() : null })), answers: {}, submitted: false });
    location.hash = '#exam';
  });
}

// ---------------------------------------------------------------- one problem
export function renderProblem(main, data, id, seed, opts = {}) {
  const m = model(data, id, seed);
  if (!m) throw new Error('no problem');
  const { p } = m;
  const a = attempts.get(m.key);
  const i = data.problems.indexOf(p), prev = data.problems[i - 1], next = data.problems[i + 1];
  const rungs = [
    ...p.hints.map((h, k) => ({ key: `hint${k + 1}`, title: `Gợi ý ${k + 1}`, note: 'biên tập', html: h, lang: 'vi' })),
    ...m.stepRungs.map((r, k) => ({ key: `step${k + 1}`, title: `Lời giải · ${r.title}`, note: r.note, html: r.html, lang: r.lang })),
    { key: 'answer', title: 'Đáp án', note: seed ? 'solver tính lại' : 'biên tập, khớp test vector', html: `${m.answerHtml}${m.answers.length ? answersTable(m.answers) : ''}`, lang: 'vi' },
  ];
  const opened = a.opened || {};
  main.innerHTML = `<article class="page" data-page="practice-${id.toLowerCase()}">
    <header class="problem-head prose">
      <p class="ch-meta"><span class="pill">Bài ${p.num}${seed ? ` · biến thể #${seed}` : ''}</span>${p.chapter != null ? `<a href="#ch${pad2(p.chapter)}">Chương ${p.chapter}</a>` : ''}${p.level ? `<span>${LEVEL[p.level]} (biên tập)</span>` : ''}<span>Nguồn: <code>${esc(p.src)}</code>${seed ? ' (số đã đổi)' : ''}</span></p>
      <h1 lang="en">${p.titleHtml}</h1>
      <p class="variant-bar">${seed ? `<a class="btn small" href="${route(id)}">Về đề gốc</a> ` : ''}${PROBLEM_SOLVER[id] ? `<a class="btn small" href="${route(id, newSeed())}">Biến thể số mới</a>` : ''}</p>
    </header>
    ${seed ? '<p class="notes-empty" style="margin:-.5rem 0 1rem">Biến thể do máy tạo từ cùng mô hình; đề gốc không bị ghi đè. Gợi ý dùng chung với đề gốc, lời giải và đáp số do solver tính.</p>' : ''}
    <section class="statement prose" lang="en" aria-label="Đề bài">${m.statement}</section>
    <section class="attempt field">
      <label for="attempt">Bài làm của bạn <span class="saved" id="saved">${a.text ? 'đã lưu' : ''}</span></label>
      <textarea id="attempt" placeholder="Viết các bước giải trước khi mở gợi ý. Tự lưu trong trình duyệt.">${esc(a.text)}</textarea>
    </section>
    <div class="ask-bar" aria-label="Ask Claude">
      <span class="ask-lbl">Ask Claude:</span>
      ${modesFor('problem').map((x) => `<button type="button" class="btn small" data-ask-mode="${x.id}">${esc(x.label)}</button>`).join('')}
    </div>
    ${numericHtml(m, a.numbers || {})}
    <section class="ladder" aria-label="Thang gợi ý">
      <h2>Thang gợi ý</h2>
      <p>Mở từng nấc khi đã thử. Gợi ý và đáp án là phần biên tập; lời giải đề gốc là nguyên văn pack.</p>
      ${rungs.map((r, k) => {
        const isOpen = !!opened[r.key], canOpen = k === 0 || !!opened[rungs[k - 1].key];
        return `<div class="rung${isOpen ? ' open' : ''}" data-rung="${r.key}"><span class="dot" aria-hidden="true">${k + 1}</span>
          <h3>${r.title}<small>${r.note}</small></h3>
          ${isOpen ? `<div class="content prose" lang="${r.lang}" tabindex="-1">${r.html}</div>` : `<button class="btn small" data-open="${r.key}" ${canOpen ? '' : 'disabled'}>${canOpen ? 'Mở' : 'Mở nấc trước'}</button>`}</div>`;
      }).join('')}
      ${rungs.some((r) => !opened[r.key]) ? '<button class="btn quiet small" data-open-all>Mở hết</button>' : ''}
      ${m.solverSteps && opened.answer ? `<details class="box" style="background:var(--paper-2)"><summary><header><h3>Các bước của solver (biên tập)</h3></header></summary>
        <ol class="steps">${m.solverSteps.map((s) => `<li><b>${esc(s.title)}.</b> ${mathHtml(s.md)}</li>`).join('')}</ol></details>` : ''}
    </section>
    ${selfGradeHtml(m.key)}
    <footer class="ch-foot">
      ${prev ? `<a class="next" style="text-align:left" href="${route(prev.id)}"><small>Bài trước</small><span>Bài ${prev.num}</span></a>` : '<span></span>'}
      ${next ? `<a class="next" href="${route(next.id)}"><small>Bài sau</small><span>Bài ${next.num}</span></a>` : ''}
    </footer>
  </article>`;
  renderMath(main);

  const ta = main.querySelector('#attempt'), saved = main.querySelector('#saved');
  let t;
  ta.addEventListener('input', () => {
    clearTimeout(t); saved.textContent = 'đang lưu…';
    t = setTimeout(() => { saved.textContent = attempts.save(m.key, { text: ta.value }) ? 'đã lưu' : 'không lưu được (bộ nhớ đầy?)'; }, 400);
  });
  const numbers = () => Object.fromEntries([...main.querySelectorAll('[data-ans]')].map((x) => [x.dataset.ans, x.value]));
  main.querySelector('[data-check]')?.addEventListener('click', () => {
    const r = checkNumbers(main, m);
    attempts.save(m.key, { numbers: numbers() });
    main.querySelector('.num-summary').textContent = r.filled ? `${r.ok}/${r.total} đúng${r.close ? `, ${r.close} gần đúng` : ''}` : 'Chưa nhập số nào.';
  });
  if (a.numbers) checkNumbers(main, m);
  main.querySelector('.ladder').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open],[data-open-all]');
    if (!b) return;
    const op = { ...(attempts.get(m.key).opened || {}) }, now = new Date().toISOString();
    if (b.hasAttribute('data-open-all')) rungs.forEach((r) => (op[r.key] ||= now)); else op[b.dataset.open] = now;
    attempts.save(m.key, { opened: op, text: ta.value, numbers: numbers() });
    const y = window.scrollY;
    renderProblem(main, data, id, seed, opts);
    window.scrollTo(0, y);
    main.querySelector(`[data-rung="${b.dataset.open}"] .content`)?.focus({ preventScroll: true });
  });
  bindSelfGrade(main, { key: m.key, base: id, chapter: p.chapter });
  const readAskCtx = () => {
    const typedNums = m.answers
      .map((x) => { const v = main.querySelector(`[data-ans="${x.key}"]`)?.value?.trim(); return v ? `${x.label}: ${v}` : null; })
      .filter(Boolean);
    const solParts = m.stepRungs.map((s) => (s.title ? `${s.title}: ${htmlToText(s.html)}` : htmlToText(s.html)));
    if (m.answerHtml) solParts.push(htmlToText(m.answerHtml));
    return {
      kind: 'problem',
      title: `Bài ${p.num}${seed ? ` · biến thể #${seed}` : ''} · ${p.title}`,
      src: seed ? `${p.src} (biến thể #${seed})` : p.src,
      text: htmlToText(m.statement),
      attempt: ta.value,
      numbers: typedNums,
      solution: solParts.join('\n\n'),
      answers: m.answers.map((x) => `${x.label}: ${fmt(x.value)}`).join('; '),
    };
  };
  opts.setAsk?.(readAskCtx);
  main.querySelector('.ask-bar')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ask-mode]');
    if (b) opts.onAsk?.(b.dataset.askMode, readAskCtx());
  });
}

// ---------------------------------------------------------------- exam
export function renderExam(main, data) {
  stopTimers();
  const st = examState.get();
  if (!st) { main.innerHTML = '<article class="page prose"><h1>Chế độ đề thi</h1><p>Chưa có đề nào. <a href="#practice">Tạo đề ở trang Luyện bài</a>.</p></article>'; return; }
  const items = st.items.map((it) => ({ ...it, m: model(data, it.id, it.seed) })).filter((x) => x.m);
  const end = st.startedAt + st.minutes * 60000;
  const results = st.submitted ? items.map((it) => {
    let ok = 0, close = 0;
    for (const a of it.m.answers) { const g = grade(st.answers[it.m.key]?.[a.key] || '', a.value); if (g === 'correct') ok++; else if (g === 'close') close++; }
    return { ok, close, total: it.m.answers.length };
  }) : null;
  main.innerHTML = `<article class="page" data-page="exam">
    <header class="ch-head prose"><h1>Đề thi luyện tập</h1>
      <p class="exam-bar"><span class="pill timer" aria-live="off"></span> ${items.length} bài · ${st.minutes} phút · ${st.submitted ? 'đã nộp' : 'gợi ý bị ẩn'}</p></header>
    ${items.map((it, k) => `<section class="exam-item" data-key="${esc(it.m.key)}">
      <h2 class="section-title">Câu ${k + 1} · Bài ${it.m.p.num}${it.seed ? ` (biến thể #${it.seed})` : ''} · Chương ${it.m.p.chapter}${results ? ` · đáp số: ${results[k].ok}/${results[k].total} đúng${results[k].close ? `, ${results[k].close} gần đúng` : ''}` : ''}</h2>
      <div class="statement prose" lang="en">${it.m.statement}</div>
      <label class="field attempt"><span>Bài làm</span><textarea data-work="${esc(it.m.key)}" ${st.submitted ? 'readonly' : ''}>${esc(st.answers[it.m.key]?._work || '')}</textarea></label>
      ${numericHtml(it.m, st.answers[it.m.key] || {}, { reveal: false })}
      ${st.submitted ? `<details class="box" style="background:var(--paper-2)" open><summary><header><h3>Lời giải và đáp số</h3></header></summary>
        ${it.seed ? `<ol class="steps">${it.m.stepRungs.map((s) => `<li>${s.html}</li>`).join('')}</ol>` : `<div class="prose" lang="en">${it.m.stepRungs.map((s) => s.html).join('')}</div>`}
        ${answersTable(it.m.answers)}</details>${selfGradeHtml(it.m.key)}` : ''}
    </section>`).join('')}
    <p>${st.submitted ? '<button class="btn" data-end>Kết thúc và xoá đề</button> <a class="btn quiet" href="#practice">Về Luyện bài</a>' : '<button class="btn primary" data-submit>Nộp bài</button>'}</p>
  </article>`;
  renderMath(main);
  const save = () => {
    const cur = examState.get(); if (!cur || cur.submitted) return;
    for (const sec of main.querySelectorAll('.exam-item')) {
      const k = sec.dataset.key;
      cur.answers[k] = { ...Object.fromEntries([...sec.querySelectorAll('[data-ans]')].map((x) => [x.dataset.ans, x.value])), _work: sec.querySelector('[data-work]').value };
    }
    examState.set(cur);
  };
  const submit = () => { save(); const cur = examState.get(); cur.submitted = true; examState.set(cur); renderExam(main, data); window.scrollTo(0, 0); };
  main.querySelector('article').addEventListener('input', save); // not on <main>: it outlives this render
  main.querySelector('[data-submit]')?.addEventListener('click', () => { if (confirm('Nộp bài? Sau khi nộp không sửa được.')) submit(); });
  main.querySelector('[data-end]')?.addEventListener('click', () => { examState.clear(); location.hash = '#practice'; });
  if (st.submitted) {
    for (const it of items) {
      const sec = main.querySelector(`.exam-item[data-key="${CSS.escape(it.m.key)}"]`);
      checkNumbers(sec, it.m);
      bindSelfGrade(sec, { key: it.m.key, base: it.id, chapter: it.m.p.chapter });
    }
  }
  const tick = () => {
    const el = main.querySelector('.timer');
    if (!el || !el.isConnected) return stopTimers();
    if (st.submitted) { el.textContent = 'Đã nộp'; return stopTimers(); }
    const left = Math.max(0, end - Date.now());
    el.textContent = `Còn ${Math.floor(left / 60000)}:${pad2(Math.floor((left % 60000) / 1000))}`;
    if (left === 0) { stopTimers(); submit(); }
  };
  tick();
  if (!st.submitted) timer = setInterval(tick, 1000);
}
