// Markdown file -> { title, sections:[{id,title,blocks:[{id,type,html,src}]}] }.
// Math is extracted first (lib/math.mjs); links are resolved by a caller-supplied map.
import MarkdownIt from 'markdown-it';
import { extractMath, restoreMath, restorePlain, lintLostMath } from './math.mjs';

const md = new MarkdownIt({ html: true, linkify: false, typographer: false });

export function slugify(s) {
  return s
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'section';
}

// Apply an explicit fix table. Each `find` must occur exactly once; the newline count
// must not change, so source line numbers stay valid.
export function applyFixes(text, fixes, file) {
  const applied = [];
  for (const f of fixes.filter((f) => f.file === file)) {
    const count = text.split(f.find).length - 1;
    if (count !== 1) throw new Error(`${file}: fix "${f.find}" matched ${count} times (expected 1)`);
    if ((f.find.match(/\n/g) || []).length !== (f.replace.match(/\n/g) || []).length) {
      throw new Error(`${file}: fix "${f.find}" changes the line count`);
    }
    const line = text.slice(0, text.indexOf(f.find)).split('\n').length;
    text = text.replace(f.find, f.replace);
    applied.push({ file, line, find: f.find, replace: f.replace, why: f.why });
  }
  return { text, applied };
}

/**
 * @param {string} source       raw markdown
 * @param {object} o
 * @param {string} o.file        pack-relative path, used in `src`
 * @param {(href:string)=>{href?:string, external?:boolean, unlink?:boolean, figure?:string}} o.resolve
 */
export function renderDoc(source, { file, resolve }) {
  // `<a id="x"></a>` alone on a line marks the section that follows. Blank it (line numbers stay).
  const anchorLines = [];
  source = source.split('\n').map((ln, i) => {
    const m = ln.match(/^<a id="([\w-]+)"><\/a>\s*$/);
    if (!m) return ln;
    anchorLines.push({ id: m[1], line: i + 1 });
    return ' '.repeat(ln.length); // same length: math span offsets stay valid
  }).join('\n');
  const { text, spans, lineMap, errors } = extractMath(source);
  if (errors.length) {
    throw new Error(`${file}: math delimiter errors: ${errors.map((e) => `line ${e.line} ${e.msg}`).join('; ')}`);
  }
  const lint = lintLostMath(text, lineMap).map((f) => ({ file, ...f }));
  const links = []; // {href, kind}
  const env = {};
  const tokens = md.parse(text, env);

  // Resolve links and images in place.
  for (const t of tokens) {
    if (t.type !== 'inline' || !t.children) continue;
    const stack = [];
    for (const c of t.children) {
      if (c.type === 'link_open') {
        let r = resolve(c.attrGet('href'));
        if (r.figure) r = { unlink: true }; // text link to a figure: the figure itself is already on the page
        stack.push(c);
        c.meta = { ...r };
        links.push({ from: file, href: c.attrGet('href'), to: r.href ?? null, kind: r.unlink ? 'unlinked' : r.external ? 'external' : 'internal' });
        if (r.unlink) continue;
        c.attrSet('href', r.href);
        if (r.external) { c.attrSet('target', '_blank'); c.attrSet('rel', 'noopener noreferrer'); }
      } else if (c.type === 'link_close') {
        const o = stack.pop();
        c.meta = { unlink: !!o?.meta?.unlink };
      } else if (c.type === 'image') {
        const r = resolve(c.attrGet('src'));
        if (!r.figure) throw new Error(`${file}: image ${c.attrGet('src')} is not a pack figure`);
        c.meta = { figure: r.figure };
        links.push({ from: file, href: c.attrGet('src'), to: `figure:${r.figure}`, kind: 'figure' });
      }
    }
  }

  const renderer = md.renderer;
  const rules = {
    ...renderer.rules,
    html_block: (tk, i) => (/^<\/?(details|summary)\b/.test(tk[i].content) ? tk[i].content : md.utils.escapeHtml(tk[i].content)),
    html_inline: (tk, i) => md.utils.escapeHtml(tk[i].content),
    link_open: (tk, i, opts, e, self) => (tk[i].meta?.unlink ? '<span class="cite">' : self.renderToken(tk, i, opts)),
    link_close: (tk, i, opts, e, self) => (tk[i].meta?.unlink ? '</span>' : self.renderToken(tk, i, opts)),
    image: (tk, i) => {
      const t = tk[i];
      const alt = t.children ? t.children.map((c) => c.content).join('') : t.content;
      const esc = alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return `<img data-figure="${t.meta.figure}" alt="${esc}" loading="lazy">`;
    },
  };
  const render = (toks) => {
    const saved = renderer.rules;
    renderer.rules = rules;
    try { return restoreMath(renderer.render(toks, md.options, env), spans); } finally { renderer.rules = saved; }
  };
  const inlineText = (tok) => restorePlain(tok.content, spans);

  // Group top-level tokens into blocks.
  const groups = [];
  for (let i = 0; i < tokens.length;) {
    const t = tokens[i];
    let j = i;
    if (t.nesting === 1) {
      let depth = 0;
      for (; j < tokens.length; j++) {
        depth += tokens[j].nesting;
        if (depth === 0) break;
      }
    }
    groups.push(tokens.slice(i, j + 1));
    i = j + 1;
  }

  let title = '';
  let titleHtml = '';
  const sections = [];
  const usedIds = new Set();
  const uniq = (s) => { let id = s, k = 2; while (usedIds.has(id)) id = `${s}-${k++}`; usedIds.add(id); return id; };
  let cur = null;
  const newSection = (id, t, h) => { cur = { id: uniq(id), title: t, titleHtml: h, blocks: [] }; sections.push(cur); };

  // <details> ... </details> becomes ONE block (the app wraps every block in its own div).
  const merged = [];
  for (let k = 0; k < groups.length; k++) {
    const g = groups[k];
    if (g[0].type === 'html_block' && /^<details\b/.test(g[0].content)) {
      const parts = [g];
      let closed = /<\/details>\s*$/.test(g[0].content);
      while (!closed) {
        if (++k >= groups.length) throw new Error(`${file}: <details> without </details>`);
        parts.push(groups[k]);
        closed = groups[k][0].type === 'html_block' && /^<\/details>/.test(groups[k][0].content);
      }
      merged.push(Object.assign(parts.flat(), { details: parts }));
    } else merged.push(g);
  }
  const secStart = []; // [{ section, line }]
  for (const g of merged) {
    const t = g[0];
    const map = g.find((x) => x.map)?.map;
    const src = map ? `${file}:${lineMap[map[0]] + 1}-${lineMap[Math.max(map[1] - 1, map[0])] + 1}` : file;
    if (g.details) {
      if (!cur) newSection('intro', '', '');
      const m1 = g.find((x) => x.map)?.map; const m2 = g.details.at(-1).find((x) => x.map)?.map;
      const dsrc = `${file}:${lineMap[m1[0]] + 1}-${lineMap[Math.max(m2[1] - 1, m2[0])] + 1}`;
      cur.blocks.push({ id: `${cur.id}:${cur.blocks.length + 1}`, type: 'details', html: g.details.map((x) => render(x)).join('').trim(), src: dsrc });
      continue;
    }
    if (t.type === 'heading_open') {
      const level = +t.tag.slice(1);
      const inl = g[1];
      const plain = inlineText(inl);
      const html = render([inl]).trim();
      if (level === 1 && !title) { title = plain; titleHtml = html; continue; }
      if (level === 2) { newSection(slugify(plain), plain, html); secStart.push({ id: cur.id, line: lineMap[map[0]] + 1 }); continue; }
      if (!cur) newSection('intro', '', '');
      const id = uniq(`${cur.id}--${slugify(plain)}`);
      cur.blocks.push({ id, type: 'heading', level, text: plain, html: render(g).trim(), src });
      continue;
    }
    if (!cur) newSection('intro', '', '');
    let type = t.type.replace(/_open$/, '');
    if (type === 'paragraph') {
      const kids = g[1].children || [];
      const meaningful = kids.filter((k) => !(k.type === 'text' && !k.content.trim()) && k.type !== 'softbreak');
      if (meaningful.length === 1 && meaningful[0].type === 'image') type = 'figure';
      else if (/^\d+$/.test(g[1].content.trim())) type = 'math';
    }
    let html = render(g).trim();
    if (type === 'figure') html = html.replace(/^<p>([\s\S]*)<\/p>$/, '$1');
    cur.blocks.push({ id: `${cur.id}:${cur.blocks.length + 1}`, type, html, src });
  }

  // Tables as rows of cell HTML (used for formula cards).
  const tables = [];
  for (const g of groups) {
    if (g[0].type !== 'table_open') continue;
    const rows = [];
    let row = null;
    for (const x of g) {
      if (x.type === 'tr_open') row = [];
      else if (x.type === 'inline' && row) row.push(render([x]).trim());
      else if (x.type === 'tr_close') rows.push(row), (row = null);
    }
    tables.push({ line: lineMap[g[0].map[0]] + 1, rows });
  }

  // anchor id -> id of the first section that starts after it
  const anchors = {};
  for (const a of anchorLines) {
    const sec = secStart.find((x) => x.line > a.line);
    if (!sec) throw new Error(`${file}:${a.line}: anchor "${a.id}" is not followed by a section`);
    if (anchors[a.id]) throw new Error(`${file}: duplicate anchor "${a.id}"`);
    anchors[a.id] = sec.id;
  }
  return { title, titleHtml, sections, spans, lint, links, tables, anchors };
}
