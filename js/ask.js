// Build context-aware prompts for Claude using the personas in AGENTS.md.
// Pure string helpers here are tested in Node; no API keys or network calls.

export const MODES = [
  { id: 'explain', label: 'Explain this', persona: 'Concept Architect', scopes: ['block', 'problem'] },
  { id: 'drill', label: 'Drill me', persona: 'Socratic Examiner', scopes: ['block', 'problem'] },
  { id: 'grade', label: 'Grade my attempt', persona: 'Exam & Problem Setter', scopes: ['problem'] },
  { id: 'variant', label: 'Make a variant', persona: 'Exam & Problem Setter', scopes: ['problem'] },
];

export const modesFor = (kind = 'block') => MODES.filter((m) => m.scopes.includes(kind));

const ROLE_INSTRUCTIONS = {
  explain: [
    'Hãy đóng vai **Concept Architect** (giảng viên Advanced Microeconomics, Pre-Master K14).',
    'Giải thích nội dung dưới đây bằng tiếng Việt rõ ràng, giữ nguyên thuật ngữ kinh tế và toán bằng tiếng Anh, theo đúng 4 bước:',
    '1. **Intuition First:** Trực giác kinh tế và trực quan hình học (tại sao khái niệm/mô hình này tồn tại).',
    '2. **Mathematical Definition:** Định nghĩa chính thức, công thức LaTeX và điều kiện ràng buộc (FOC/SOC/KKT nếu có) từng bước.',
    '3. **Concrete Example:** Một ví dụ số hoặc hàm cụ thể minh hoạ.',
    '4. **Key Takeaways & Pitfalls:** Điểm cần nhớ và các bẫy thường gặp khi làm bài thi.',
  ].join('\n'),

  drill: [
    'Hãy đóng vai **Socratic Examiner** (Grill & Drill Coach cho Advanced Microeconomics, Pre-Master K14).',
    'Dựa trên nội dung dưới đây, hãy hỏi tôi **2 đến 3 câu hỏi tăng dần độ khó** để kiểm tra hiểu biết sâu (trực giác, bước toán, điều kiện góc/biên, diễn giải kinh tế).',
    '**Chờ tôi trả lời rồi mới chấm**, sửa ngộ nhận và hỏi đào sâu thêm — chưa đưa lời giải ngay.',
    'Trao đổi bằng tiếng Việt, giữ thuật ngữ tiếng Anh.',
  ].join('\n'),

  grade: [
    'Hãy đóng vai **Exam & Problem Setter** (chấm thi Advanced Microeconomics, Pre-Master K14).',
    'Dựa trên đề bài và đáp án chuẩn dưới đây, hãy **chấm bài làm của tôi từng bước**: chỉ ra bước đúng, lỗi sai (dấu, quên SOC, góc/biên, chuẩn hoá, diễn giải), trừ điểm có lý do cụ thể và chỉ cách sửa.',
    'Nếu phần bài làm của tôi đang trống, đừng giải hộ ngay — hãy hỏi tôi nêu hướng làm trước.',
    'Trao đổi bằng tiếng Việt, giữ thuật ngữ tiếng Anh.',
  ].join('\n'),

  variant: [
    'Hãy đóng vai **Exam & Problem Setter** (Advanced Microeconomics, Pre-Master K14).',
    'Dựa trên đề bài dưới đây, hãy tạo **một đề bài tương tự nhưng đổi số/tham số** (đảm bảo tham số hợp lệ, nghiệm rõ ràng) để tôi tự luyện.',
    '**Chưa đưa lời giải hay đáp số ngay** — chỉ viết đề bài mới bằng tiếng Anh chuẩn như đề gốc và chờ tôi trả lời.',
  ].join('\n'),
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, k) => {
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  return ENT[k.toLowerCase()] ?? m;
});

/** Convert build/solver HTML into plain text while keeping TeX math as $...$ and $$...$$. */
export function htmlToText(html) {
  if (!html) return '';
  const withMath = String(html).replace(/<(div|span)\b([^>]*\bclass="[^"]*\bm\b[^"]*"[^>]*)>([\s\S]*?)<\/\1>/gi, (_, __, attrs, inner) => {
    const tex = decode(inner.replace(/<[^>]+>/g, '')).trim();
    const cls = attrs.match(/class="([^"]*)"/i)?.[1] || '';
    return /\bd\b/.test(cls) ? `\n$$${tex}$$\n` : `$${tex}$`;
  });
  return decode(
    withMath
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|tr|h[1-6]|div|blockquote|table|section)>/gi, '\n')
      .replace(/<(td|th)\b[^>]*>/gi, ' | ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** Extract readable text + TeX from a rendered DOM block element. */
export function blockText(el) {
  if (!el) return '';
  const clone = el.cloneNode(true);
  clone.querySelectorAll('.blk-tools').forEach((x) => x.remove());
  clone.querySelectorAll('img[alt]').forEach((img) => {
    const alt = img.getAttribute('alt')?.trim();
    if (alt) img.replaceWith(`[Figure: ${alt}] `);
  });
  clone.querySelectorAll('.m').forEach((m) => {
    const tex = m.querySelector('annotation')?.textContent ?? m.textContent;
    m.textContent = m.classList.contains('d') ? `\n$$${tex}$$\n` : `$${tex}$`;
  });
  clone.querySelectorAll('p, li, tr, h1, h2, h3, h4, blockquote, summary').forEach((b) => b.append('\n'));
  return clone.textContent.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
}

/** Build the complete prompt string for a mode + context object. */
export function buildPrompt(modeId, ctx) {
  const mode = MODES.find((m) => m.id === modeId) || MODES[0];
  const parts = [ROLE_INSTRUCTIONS[mode.id], '', '---'];
  if (ctx?.title) parts.push(`Ngữ cảnh: ${ctx.title}`);
  if (ctx?.src) parts.push(`Nguồn: ${ctx.src}`);
  parts.push('');
  parts.push(ctx?.kind === 'problem' ? '### Đề bài' : '### Đoạn đang đọc');
  parts.push(ctx?.text?.trim() || '(trống)');

  if (mode.id === 'grade') {
    parts.push('', '### Bài làm của tôi');
    const work = [];
    if (ctx?.attempt?.trim()) work.push(ctx.attempt.trim());
    if (ctx?.numbers?.length) work.push(`Đáp số tôi nhập: ${ctx.numbers.join('; ')}`);
    parts.push(work.length ? work.join('\n\n') : '(chưa nhập)');

    if (ctx?.solution?.trim() || ctx?.answers?.trim()) {
      parts.push('', '### Đáp án chuẩn để đối chiếu');
      if (ctx.solution?.trim()) parts.push(ctx.solution.trim());
      if (ctx.answers?.trim()) parts.push(`Đáp số: ${ctx.answers.trim()}`);
    }
  }
  return parts.join('\n');
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Render the Ask Claude drawer HTML. */
export function askDrawerHtml({ ctx, modeId }) {
  const head = `<div class="drawer-head"><h2>Ask Claude</h2>
    <button class="icon-btn" data-close-drawer aria-label="Đóng Ask Claude"><svg><use href="#i-x"/></svg></button></div>`;
  if (!ctx) {
    return `${head}<div class="drawer-body"><p class="notes-empty">Mở một chương, tài liệu, hoặc bài luyện tập để tạo prompt cho đoạn đang đọc hoặc bài đang làm.</p></div>`;
  }
  if (ctx.blocked) {
    return `${head}<div class="drawer-body"><p class="notes-empty">${esc(ctx.blocked)}</p></div>`;
  }
  const available = modesFor(ctx.kind);
  const active = available.find((m) => m.id === modeId) || available[0];
  const prompt = buildPrompt(active.id, ctx);
  return `${head}
    <div class="drawer-body ask-panel">
      <div class="ask-ctx">
        <div class="ask-ctx-title">${esc(ctx.title || 'Nội dung đang mở')}</div>
        ${ctx.src ? `<div class="ask-ctx-src">Nguồn: <code>${esc(ctx.src)}</code></div>` : ''}
      </div>
      <div class="ask-modes" role="group" aria-label="Chế độ hỏi">
        ${available.map((m) => `<button type="button" class="btn small${m.id === active.id ? ' active' : ''}" data-ask-switch="${m.id}" aria-pressed="${m.id === active.id}">${esc(m.label)}</button>`).join('')}
      </div>
      <p class="ask-persona">Persona: <strong>${esc(active.persona)}</strong></p>
      <label class="sr-only" for="ask-prompt">Prompt để dán vào Claude</label>
      <textarea id="ask-prompt" class="ask-prompt">${esc(prompt)}</textarea>
      <div class="ask-actions">
        <button type="button" class="btn primary" data-ask-copy>Copy prompt</button>
        <span class="notes-empty">Bấm Copy rồi dán vào Claude (không gọi API).</span>
      </div>
    </div>`;
}
