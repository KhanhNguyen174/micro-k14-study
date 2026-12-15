// Build pipeline tests. Needs the pack locally (path in tools/local.config.json or MK14_PACK);
// the pack is not in the repo, so these tests are skipped where it is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import katex from 'katex';
import { build } from '../tools/build.mjs';

const root = new URL('..', import.meta.url).pathname;
const cfgPath = join(root, 'tools/local.config.json');
const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
const pack = process.env.MK14_PACK || cfg.pack;
const skip = !pack || !existsSync(pack) ? 'revision pack not available on this machine' : false;

let out, report;
const run = () => {
  if (!report) {
    out = mkdtempSync(join(tmpdir(), 'mk14-build-'));
    report = build({ pack, editorial: cfg.editorial, out, quiet: true });
  }
  return report;
};

// Independent delimiter count straight from the source text (no shared code with the extractor).
function countDelims(s) {
  const c = (re) => (s.match(re) || []).length;
  const dd = c(/\$\$/g);
  const single = c(/\$/g) - 2 * dd;
  return { inline: c(/\\\(/g) + single / 2, display: c(/\\\[/g) + dd / 2 };
}

test('every delimiter pair in every source becomes exactly one math span', { skip }, () => {
  const r = run();
  for (const [file, f] of Object.entries(r.files)) {
    const want = countDelims(f.fixedSource);
    assert.equal(f.inline, want.inline, `${file}: inline spans`);
    assert.equal(f.display, want.display, `${file}: display spans`);
  }
  assert.equal(r.files['learning/01_CONSUMERS_AND_DEMAND.md'].inline, 201);
  assert.equal(r.files['learning/01_CONSUMERS_AND_DEMAND.md'].display, 29);
});

test('each span is byte-identical to its source substring', { skip }, () => {
  const r = run();
  const closeOf = { '\\(': '\\)', '\\[': '\\]', $$: '$$', $: '$' };
  for (const [file, f] of Object.entries(r.files)) {
    for (const s of f.spans) {
      assert.equal(f.fixedSource.slice(s.start, s.end), s.open + s.tex + closeOf[s.open], `${file}@${s.start}`);
    }
  }
});

test('KaTeX parses every formula (throwOnError)', { skip }, () => {
  const r = run();
  let n = 0;
  for (const [file, f] of Object.entries(r.files)) {
    for (const s of f.spans) {
      assert.doesNotThrow(() => katex.renderToString(s.tex, { displayMode: s.display, throwOnError: true, strict: 'ignore' }), `${file}: ${s.tex}`);
      n++;
    }
  }
  for (const s of r.editorialSpans) {
    assert.doesNotThrow(() => katex.renderToString(s.tex, { displayMode: s.display, throwOnError: true, strict: 'ignore' }), `editorial: ${s.tex}`);
  }
  assert.ok(r.editorialSpans.length > 0, 'editorial hints contain math');
  assert.ok(n > 1500, `expected >1500 formulas, got ${n}`);
});

test('no formula lost its delimiters; every pack fix applied', { skip }, () => {
  const r = run();
  assert.deepEqual(r.lint, []);
  assert.equal(r.fixes.length, 2);
});

test('output HTML has no leftover placeholders and no raw delimiters outside math', { skip }, () => {
  run();
  const files = ['guide.json', 'formulas.json', 'problems.json', 'exam-signals.json', 'corrections.json',
    ...readdirSync(join(out, 'chapters')).map((f) => `chapters/${f}`)];
  for (const f of files) {
    const s = readFileSync(join(out, f), 'utf8');
    assert.ok(!/[-]/.test(s), `${f}: placeholder left`);
    const outside = s.replace(/<(span|div) class=\\"m( d)?\\">.*?<\/\1>/g, '');
    assert.ok(!/\\\\\(|\\\\\[|\$\$/.test(outside), `${f}: raw delimiter outside math`);
  }
});

test('every internal link and figure resolves', { skip }, () => {
  const r = run();
  const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
  const routes = new Set(['#home', '#guide', '#formulas', '#practice', '#signals', '#corrections', ...manifest.chapters.map((c) => `#ch${c.num}`)]);
  for (const l of r.links) {
    if (l.kind === 'internal') assert.ok(routes.has(l.to), `${l.from}: ${l.href} -> ${l.to}`);
    if (l.kind === 'figure') assert.ok(existsSync(join(out, 'figures', l.to.slice(7))), `${l.from}: ${l.href}`);
    if (l.kind === 'unlinked') assert.match(l.href, /REFERENCE_MAP|PROJECT/, `${l.from}: unexpected unlink ${l.href}`);
  }
  // Nothing in the output may point into references/ or sources/.
  for (const f of readdirSync(join(out, 'chapters'))) {
    const s = readFileSync(join(out, 'chapters', f), 'utf8');
    assert.ok(!/references\/|sources\/|REFERENCE_MAP/.test(s), `chapters/${f} mentions a forbidden path`);
  }
});

test('chapter 1 structure: sections, src lines, self-check, figures', { skip }, () => {
  run();
  const ch = JSON.parse(readFileSync(join(out, 'chapters/01.json'), 'utf8'));
  assert.equal(ch.sections[0].id, 'intro');
  assert.ok(ch.sections.some((s) => s.id === '4-derive-interpret-and-check-consumer-demand'));
  const blocks = ch.sections.flatMap((s) => s.blocks);
  assert.ok(blocks.every((b) => /^learning\/01_CONSUMERS_AND_DEMAND\.md:\d+-\d+$/.test(b.src)), 'every block has file:line');
  const ids = blocks.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, 'block ids unique');
  assert.equal(blocks.filter((b) => b.type === 'figure').length, 2);
  assert.ok(blocks.some((b) => b.role === 'selfcheck'));
  // "Take logs: \[...\] ... expenditure shares" is one paragraph spanning pack lines 83-102
  // (four display blocks, no blank line); src must cover exactly that range.
  const lag = blocks.find((b) => b.html.includes('\\max_{x,y&gt;0}a\\ln x+b\\ln y'));
  assert.ok(lag, 'Lagrangian block found');
  assert.equal(lag.src, 'learning/01_CONSUMERS_AND_DEMAND.md:83-102');
  // Next block starts right after it.
  const next = blocks[blocks.indexOf(lag) + 1];
  assert.equal(next.src, 'learning/01_CONSUMERS_AND_DEMAND.md:104-104');
});

test('encrypted bundle of the real content round-trips and hides every chapter title', { skip }, async () => {
  run();
  const { collect } = await import('../tools/encrypt.mjs');
  const { encryptBundle, decryptBundle } = await import('../js/crypto.js');
  const bundle = collect(out);
  const pass = 'test only: purple stapler orbit violin';
  const env = await encryptBundle(bundle, pass);
  const s = JSON.stringify(env);
  const manifest = bundle.files['manifest.json'];
  for (const c of manifest.chapters) assert.ok(!s.includes(c.shortTitle), `plaintext title "${c.shortTitle}" in envelope`);
  assert.deepEqual(await decryptBundle(env, pass), bundle);
  assert.ok(Object.keys(bundle.files).some((f) => f.startsWith('figures/')));
});

test('every lab slot points at a section that exists', { skip }, async () => {
  run();
  const { LAB_SLOTS } = await import('../js/slots.js');
  for (const [num, slots] of Object.entries(LAB_SLOTS)) {
    const ch = JSON.parse(readFileSync(join(out, `chapters/${num}.json`), 'utf8'));
    for (const s of slots) assert.ok(ch.sections.some((x) => x.id === s.after), `ch${num}: no section ${s.after}`);
  }
});
