// P7: Ask Claude prompt builder, HTML-to-TeX conversion, and drawer rendering.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODES, modesFor, htmlToText, buildPrompt, askDrawerHtml } from '../js/ask.js';

test('ask: modes match scope (block vs problem)', () => {
  assert.deepEqual(modesFor('block').map((m) => m.id), ['explain', 'drill']);
  assert.deepEqual(modesFor('problem').map((m) => m.id), ['explain', 'drill', 'grade', 'variant']);
  assert.equal(MODES.length, 4);
});

test('ask: htmlToText preserves inline and display TeX and strips tags', () => {
  const html = '<p>Maximize <span class="m">u(x,y) = x^{1/3}y^{2/3}</span> subject to:</p><div class="m d">p_1 x + p_2 y \\le m</div><p>Check &amp; verify &lt; 0.</p>';
  const out = htmlToText(html);
  assert.match(out, /Maximize \$u\(x,y\) = x\^\{1\/3\}y\^\{2\/3\}\$ subject to:/);
  assert.match(out, /\$\$p_1 x \+ p_2 y \\le m\$\$/);
  assert.match(out, /Check & verify < 0\./);
  assert.doesNotMatch(out, /<span|<div|<p/);
});

test('ask: explain & drill prompts follow AGENTS.md personas', () => {
  const ctx = { kind: 'block', title: 'Chương 1 · Consumer Behavior', src: 'beginner/01_CONSUMER.md:40-48', text: 'Slutsky equation: $\\Delta x = \\Delta x^s + \\Delta x^n$.' };
  const ex = buildPrompt('explain', ctx);
  assert.match(ex, /Concept Architect/);
  assert.match(ex, /Intuition First/);
  assert.match(ex, /Mathematical Definition/);
  assert.match(ex, /Concrete Example/);
  assert.match(ex, /Key Takeaways & Pitfalls/);
  assert.match(ex, /Chương 1 · Consumer Behavior/);
  assert.match(ex, /beginner\/01_CONSUMER\.md:40-48/);
  assert.match(ex, /Slutsky equation/);

  const dr = buildPrompt('drill', ctx);
  assert.match(dr, /Socratic Examiner/);
  assert.match(dr, /2 đến 3 câu/);
  assert.match(dr, /Chờ tôi trả lời/);
});

test('ask: grade includes attempt, numbers, and reference solution; variant omits solution', () => {
  const ctx = {
    kind: 'problem',
    title: 'Bài 3 · Cost minimization',
    src: 'PRACTICE_AND_SOLUTIONS.md §3',
    text: 'Find $L(q)$ and $K(q)$ for $f(L,K) = \\sqrt{LK}$.',
    attempt: 'MRS = w/r => K = 4L',
    numbers: ['L/q: 1/2'],
    solution: 'By tangency, $K/L = w/r = 4$, so $L = q/2, K = 2q$.',
    answers: 'L/q: 1/2; K/q: 2',
  };
  const gr = buildPrompt('grade', ctx);
  assert.match(gr, /Exam & Problem Setter/);
  assert.match(gr, /MRS = w\/r => K = 4L/);
  assert.match(gr, /Đáp số tôi nhập: L\/q: 1\/2/);
  assert.match(gr, /Đáp án chuẩn để đối chiếu/);
  assert.match(gr, /K\/L = w\/r = 4/);

  const emptyGr = buildPrompt('grade', { ...ctx, attempt: '', numbers: [] });
  assert.match(emptyGr, /\(chưa nhập\)/);

  const vr = buildPrompt('variant', ctx);
  assert.match(vr, /Exam & Problem Setter/);
  assert.match(vr, /Chưa đưa lời giải/);
  assert.doesNotMatch(vr, /Đáp án chuẩn/);
  assert.doesNotMatch(vr, /By tangency/);
});

test('ask: drawer HTML handles empty, blocked, and active states', () => {
  const empty = askDrawerHtml({ ctx: null, modeId: 'explain' });
  assert.doesNotMatch(empty, /<textarea/);

  const blocked = askDrawerHtml({ ctx: { blocked: 'Đang làm đề thi.' }, modeId: 'explain' });
  assert.match(blocked, /Đang làm đề thi/);
  assert.doesNotMatch(blocked, /<textarea/);

  const active = askDrawerHtml({
    ctx: { kind: 'problem', title: 'Bài 1', src: 'P01', text: 'Solve $x$' },
    modeId: 'drill',
  });
  assert.match(active, /data-ask-switch="grade"/);
  assert.match(active, /data-ask-switch="drill"[^>]*aria-pressed="true"/);
  assert.match(active, /Socratic Examiner/);
  assert.match(active, /data-ask-copy/);
});
