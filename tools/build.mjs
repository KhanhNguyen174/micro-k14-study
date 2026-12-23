// Build content/ from the English revision pack (read-only input).
//   node tools/build.mjs [--pack <dir>] [--editorial <dir>] [--out <dir>] [--no-video-links]
// Paths default to tools/local.config.json (gitignored: it holds machine paths).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, posix, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderDoc, applyFixes } from './lib/doc.mjs';
import { FIXES } from './pack-fixes.mjs';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');

const ROOT_FILES = {
  'STUDY_GUIDE.md': '#guide',
  'FORMULA_SHEET.md': '#formulas',
  'PRACTICE_AND_SOLUTIONS.md': '#practice',
  'WEB_VIDEO_MAPPING.md': '#signals',
  'CORRECTIONS_AND_CAVEATS.md': '#corrections',
  'README.md': '#home',
};
// Not built into the site. REFERENCE_MAP points into references/ (copyrighted books):
// its links become plain citation text.
const UNLINK = new Set(['REFERENCE_MAP.md', 'PROJECT.md']);

function makeResolver(file, { figures, noVideoLinks }) {
  const dir = posix.dirname(file);
  return (href) => {
    if (/^https?:\/\//.test(href)) {
      if (noVideoLinks && /youtube\.com|youtu\.be/.test(href)) return { unlink: true };
      return { href, external: true };
    }
    const [path, anchor] = href.split('#');
    const own = file.match(/^beginner\/(\d\d)_/) ? `ch${file.match(/^beginner\/(\d\d)_/)[1]}` : file.match(/^beginner\/CH(\d)_/) ? `ex0${file.match(/^beginner\/CH(\d)_/)[1]}` : null;
    // Same-file anchors and anchors into chapters become placeholders, patched once every chapter is parsed.
    if (!path) {
      if (!own) throw new Error(`${file}: anchor "${href}" outside a chapter`);
      return { href: `#@@${own}:${anchor}` };
    }
    const target = posix.normalize(posix.join(dir, decodeURI(path)));
    const m = target.match(/^beginner\/(\d\d)_[A-Z_]+_BEGINNER\.md$/);
    if (m) return { href: anchor ? `#@@ch${m[1]}:${anchor}` : `#ch${m[1]}` };
    const ex = target.match(/^beginner\/CH(\d)_INSTRUCTOR_EXERCISES_BEGINNER\.md$/);
    if (ex) return { href: anchor ? `#@@ex0${ex[1]}:${anchor}` : `#ex0${ex[1]}` };
    if (ROOT_FILES[target]) return { href: ROOT_FILES[target] };
    if (UNLINK.has(target) || /^(sources|references|worklog|backups)\//.test(target)) return { unlink: true };
    const f = target.match(/^(?:beginner|learning)\/figures\/([\w.-]+\.svg)$/);
    if (f) {
      if (!figures.includes(f[1])) throw new Error(`${file}: missing figure ${f[1]}`);
      return { figure: f[1] };
    }
    throw new Error(`${file}: unmapped relative link "${href}"`);
  };
}

// Past papers are editorial files: links go straight to site routes, checked once every section is known.
const examResolver = (file, figures) => (href) => {
  if (/^#(ch|ex)\d\d\/[\w-]+$/.test(href)) return { href };
  const f = href.match(/^figures\/(k\d+-[\w-]+\.svg)$/);
  if (f && figures.includes(f[1])) return { figure: f[1] };
  throw new Error(`${file}: unmapped link "${href}"`);
};

const sha = (s) => createHash('sha256').update(s).digest('hex');

function chapterExtras(doc) {
  // Self-check: a heading named "Mastery questions" / "Check yourself" and the blocks after it.
  for (const s of doc.sections) {
    let on = false;
    for (const b of s.blocks) {
      if (b.type === 'heading') on = /mastery questions|check yourself|self-check/i.test(b.text);
      if (on) b.role = 'selfcheck';
    }
  }
}

function chaptersOf(title) {
  const m = title.match(/Chapters?\s+(\d+)(?:\s*[–-]\s*(\d+))?/);
  if (!m) return [];
  const a = +m[1], b = m[2] ? +m[2] : a;
  return Array.from({ length: b - a + 1 }, (_, k) => a + k);
}

export function build({ pack, editorial, out, noVideoLinks = false, quiet = false }) {
  if (!pack || !existsSync(join(pack, 'beginner'))) throw new Error(`pack not found: ${pack}`);
  const log = quiet ? () => {} : console.log;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'chapters'), { recursive: true });
  mkdirSync(join(out, 'figures'), { recursive: true });

  const figures = readdirSync(join(pack, 'beginner/figures')).filter((f) => f.endsWith('.svg')).sort();
  const report = { files: {}, lint: [], fixes: [], links: [], figures };
  const sources = {};

  const load = (rel, { path = join(pack, rel), resolve = makeResolver(rel, { figures, noVideoLinks }) } = {}) => {
    const raw = readFileSync(path, 'utf8');
    sources[rel] = sha(raw);
    const { text, applied } = applyFixes(raw, FIXES, rel);
    report.fixes.push(...applied);
    const doc = renderDoc(text, { file: rel, resolve });
    report.files[rel] = {
      inline: doc.spans.filter((s) => !s.display).length,
      display: doc.spans.filter((s) => s.display).length,
      spans: doc.spans.map(({ tex, display, open, start, end }) => ({ tex, display, open, start, end })),
      fixedSource: text,
    };
    report.lint.push(...doc.lint);
    report.links.push(...doc.links);
    return doc;
  };
  const strip = ({ spans, lint, links, tables, ...rest }) => rest;
  const anchorMap = {}; // chapter num -> { anchor id -> section id }
  const patch = (json) => json.replace(/#@@([a-z]+\d\d):([\w-]+)/g, (_, n, a) => {
    const sec = anchorMap[n]?.[a];
    if (!sec) throw new Error(`unresolved anchor #${a} in ${n}`);
    return `#${n}/${sec}`;
  });
  const queue = []; // writes wait until every anchor of every document is known
  const write = (rel, obj) => queue.push([rel, obj]);
  const flush = () => { for (const [rel, obj] of queue.splice(0)) writeFileSync(join(out, rel), patch(JSON.stringify(obj))); };

  // Chapters
  const chapterFiles = readdirSync(join(pack, 'beginner')).filter((f) => /^\d\d_[A-Z_]+_BEGINNER\.md$/.test(f)).sort();
  const chapters = [];
  const chapterDocs = chapterFiles.map((f) => {
    const doc = load(`beginner/${f}`);
    anchorMap[`ch${f.slice(0, 2)}`] = doc.anchors;
    return [f, doc];
  });
  // Flashcards from each chapter's self-practice: question paragraph followed by its folded solution.
  // Ids are chapter + order, so they hold until the pack reorders those problems.
  const practiceCards = [];
  for (const [f, doc] of chapterDocs) {
    const num = f.slice(0, 2);
    for (const s of doc.sections.filter((x) => /^self-practice/i.test(x.title))) {
      let k = 0;
      s.blocks.forEach((q, i) => {
        const a = s.blocks[i + 1];
        if (q.type !== 'paragraph' || a?.type !== 'details') return;
        const h = s.blocks[i - 1]?.type === 'heading' ? s.blocks[i - 1] : null; // chapter 0 titles its problems with a heading
        k++;
        practiceCards.push({
          id: `sp:${num}:${k}`, kind: 'practice', chapters: [Number(num)], section: s.title,
          front: (h ? `<p><strong>${h.html.replace(/^<h\d[^>]*>|<\/h\d>$/g, '')}</strong></p>` : '') + q.html, back: a.html.replace(/^<details>\s*<summary>[\s\S]*?<\/summary>/, '').replace(/<\/details>\s*$/, '').trim(),
          summary: (a.html.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || '', src: q.src,
        });
      });
    }
  }
  for (const [f, doc] of chapterDocs) {
    const num = f.slice(0, 2);
    chapterExtras(doc);
    const shortTitle = doc.title.replace(/^\d+\s*(?:—|\.)\s*/, '').replace(/:.*$/, '').replace(/\s*\|.*$/, '');
    write(`chapters/${num}.json`, { num, file: `beginner/${f}`, shortTitle, ...strip(doc) });
    chapters.push({ num, shortTitle, title: doc.title, sections: doc.sections.map((s) => ({ id: s.id, title: s.title })) });
  }

  // Instructor exercises with worked explanations, one page per chapter (#ex01..#ex07).
  mkdirSync(join(out, 'exercises'), { recursive: true });
  const exercises = [];
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    const rel = `beginner/CH${n}_INSTRUCTOR_EXERCISES_BEGINNER.md`;
    if (!existsSync(join(pack, rel))) continue;
    const doc = load(rel);
    anchorMap[`ex0${n}`] = doc.anchors;
    write(`exercises/0${n}.json`, { num: `0${n}`, file: rel, ...strip(doc) });
    exercises.push({ num: `0${n}`, title: doc.title });
  }

  // Figures (unchanged)
  for (const f of figures) copyFileSync(join(pack, 'beginner/figures', f), join(out, 'figures', f));

  // Past papers retyped with checked solutions: editorial/exams/<COHORT>_EXAM_<n>.md -> #past-<cohort>-<n>.
  const exams = [];
  const examDir = editorial && join(editorial, 'exams');
  if (examDir && existsSync(examDir)) {
    mkdirSync(join(out, 'exams'), { recursive: true });
    const figDir = join(examDir, 'figures');
    const examFigures = existsSync(figDir) ? readdirSync(figDir).filter((f) => f.endsWith('.svg')).sort() : [];
    for (const f of examFigures) {
      if (figures.includes(f)) throw new Error(`exam figure ${f} would overwrite a pack figure`);
      copyFileSync(join(figDir, f), join(out, 'figures', f));
    }
    const known = new Set();
    for (const [rel, obj] of queue) {
      const m = rel.match(/^(chapters|exercises)\/(\d\d)\.json$/);
      if (m) for (const s of obj.sections) known.add(`#${m[1] === 'chapters' ? 'ch' : 'ex'}${m[2]}/${s.id}`);
    }
    for (const f of readdirSync(examDir).sort()) {
      const m = f.match(/^([A-Z0-9]+)_EXAM_(\d+)\.md$/);
      if (!m) continue;
      const rel = `editorial/exams/${f}`;
      const doc = load(rel, { path: join(examDir, f), resolve: examResolver(rel, examFigures) });
      for (const l of doc.links) if (l.kind === 'internal' && !known.has(l.to)) throw new Error(`${rel}: no section ${l.to}`);
      const id = `${m[1].toLowerCase()}-${m[2]}`;
      const title = doc.title.replace(/\s*\|\s*/, ' · ');
      write(`exams/${id}.json`, { id, file: rel, ...strip(doc), title });
      exams.push({ id, title, parts: doc.sections.filter((s) => s.title).map((s) => s.title) });
    }
    figures.push(...examFigures);
  }

  // Study guide, formulas, signals, corrections, problems
  write('guide.json', strip(load('STUDY_GUIDE.md')));

  const fdoc = load('FORMULA_SHEET.md');
  const SECTION_CH = { consumers: [1], 'production-and-competition': [2, 3], 'exchange-equilibrium': [3], 'monopoly-and-monopsony': [4], games: [5], 'market-failures': [6], risk: [7] };
  const cards = [];
  let tIdx = 0;
  for (const s of fdoc.sections) {
    for (const b of s.blocks) {
      if (b.type === 'table') {
        const t = fdoc.tables[tIdx++];
        t.rows.slice(1).forEach((r, k) => cards.push({ id: `${b.id}:r${k + 1}`, section: s.title, chapters: SECTION_CH[s.id] || [], front: r[0], back: r.slice(1).join(' · '), src: b.src }));
      } else if (b.type === 'math') {
        cards.push({ id: b.id, section: s.title, chapters: SECTION_CH[s.id] || [], front: s.title, back: b.html, src: b.src });
      }
    }
  }
  write('formulas.json', { ...strip(fdoc), cards });
  write('cards.json', { cards: [...cards.map((c) => ({ ...c, kind: 'formula' })), ...practiceCards] });

  const sdoc = load('WEB_VIDEO_MAPPING.md');
  const signalsByChapter = {};
  for (const s of sdoc.sections) {
    let ch = null;
    for (const b of s.blocks) {
      if (b.type === 'heading') { ch = chaptersOf(b.text)[0] ?? null; continue; }
      if (ch != null) (signalsByChapter[ch] ||= []).push(b);
    }
  }
  write('exam-signals.json', { ...strip(sdoc), byChapter: signalsByChapter });

  const cdoc = load('CORRECTIONS_AND_CAVEATS.md');
  const correctionsByChapter = {};
  for (const s of cdoc.sections) for (const ch of chaptersOf(s.title)) (correctionsByChapter[ch] ||= []).push({ id: s.id, title: s.title, titleHtml: s.titleHtml, blocks: s.blocks });
  write('corrections.json', { ...strip(cdoc), byChapter: correctionsByChapter });

  const pdoc = load('PRACTICE_AND_SOLUTIONS.md');
  const ed = editorial && existsSync(join(editorial, 'problems.json')) ? JSON.parse(readFileSync(join(editorial, 'problems.json'), 'utf8')) : {};
  if (editorial) sources['editorial/problems.json'] = sha(JSON.stringify(ed));
  // Editorial text (hints, answers) is Markdown with math, rendered like the pack.
  report.editorialSpans = [];
  const snippet = (str, where) => {
    const d = renderDoc(str, { file: `editorial/problems.json#${where}`, resolve: (h) => { throw new Error(`editorial ${where}: links not allowed (${h})`); } });
    report.editorialSpans.push(...d.spans);
    report.lint.push(...d.lint);
    return d.sections.flatMap((s) => s.blocks).map((b) => b.html).join('');
  };
  const problems = [];
  const extra = [];
  for (const s of pdoc.sections) {
    const m = s.title.match(/^(\d+)\.\s+(.*)$/);
    if (!m) { extra.push(s); continue; }
    const id = `P${m[1].padStart(2, '0')}`;
    const cut = s.blocks.findIndex((b) => b.type === 'heading' && /^solution$/i.test(b.text));
    const e = ed[id] || {};
    problems.push({
      id, num: +m[1], title: m[2], titleHtml: s.titleHtml.replace(/^\d+\.\s+/, ''),
      statement: cut < 0 ? s.blocks : s.blocks.slice(0, cut),
      solution: cut < 0 ? [] : s.blocks.slice(cut + 1),
      chapter: e.chapter ?? null, level: e.level ?? null,
      hints: (e.hints || []).map((h, k) => snippet(h, `${id}.hint${k + 1}`)),
      answer: e.answer ? snippet(e.answer, `${id}.answer`) : null,
      src: `PRACTICE_AND_SOLUTIONS.md §${m[1]}`,
    });
  }
  write('problems.json', { title: pdoc.title, intro: pdoc.sections.find((s) => s.id === 'intro') || null, problems, extra: extra.filter((s) => s.id !== 'intro') });

  flush();

  // Manifest
  const outputs = {};
  for (const d of ['', 'chapters', 'exercises', 'exams', 'figures']) {
    if (!existsSync(join(out, d))) continue;
    for (const f of readdirSync(join(out, d))) {
      if (!f.includes('.')) continue;
      outputs[posix.join(d, f)] = sha(readFileSync(join(out, d, f)));
    }
  }
  const cacheVersion = sha(JSON.stringify(outputs)).slice(0, 12);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({
    app: 'mk14', builtAt: new Date().toISOString(), cacheVersion, videoLinks: !noVideoLinks,
    chapters, exercises, exams, sources, figures, files: Object.keys(outputs).concat('manifest.json').sort(),
  }));

  log(`build: ${chapters.length} chapters, ${figures.length} figures, ${problems.length} problems, ${exams.length} past papers, ${cards.length} formula cards, ${practiceCards.length} practice cards`);
  log(`build: ${Object.values(report.files).reduce((a, f) => a + f.inline + f.display, 0)} math spans; ${report.fixes.length} pack fixes; ${report.lint.length} lint findings; ${report.links.filter((l) => l.kind === 'unlinked').length} links rendered as citations`);
  for (const l of report.lint) log(`  LINT ${l.file}:${l.line} ${l.msg}: ${l.text}`);
  return report;
}

// CLI
if (process.argv[1] && resolvePath(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const cfgPath = join(ROOT, 'tools/local.config.json');
  const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
  try {
    const report = build({
      pack: opt('--pack') || cfg.pack,
      editorial: opt('--editorial') || cfg.editorial,
      out: opt('--out') || join(ROOT, 'content'),
      noVideoLinks: args.includes('--no-video-links'),
    });
    if (report.lint.length) { console.error(`build: FAILED, ${report.lint.length} formula(s) look like they lost their $ delimiters. Add them to tools/pack-fixes.mjs.`); process.exit(1); }
  } catch (e) {
    console.error(`build: FAILED: ${e.message}`);
    process.exit(1);
  }
}
