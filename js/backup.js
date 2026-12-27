// Export / import of personal data (notes, progress, attempts, log, cards, settings, highlights).
// Pure functions. Envelope: { app:'mk14', version:1, profile, exportedAt, data }.
export const VERSION = 1;
export const KINDS = ['notes', 'progress', 'attempts', 'log', 'cards', 'settings', 'highlights'];

export function makeExport(data, profile, now = new Date()) {
  return { app: 'mk14', version: VERSION, profile, exportedAt: now.toISOString(), data };
}

/** Parse and validate. Throws an Error with a message fit to show the user. */
export function parseExport(text) {
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('Tệp không phải JSON.'); }
  if (!env || env.app !== 'mk14' || typeof env.data !== 'object' || env.data === null) throw new Error('Đây không phải tệp xuất của web Micro K14.');
  if (env.version !== VERSION) throw new Error(`Tệp xuất phiên bản ${env.version}; web này đọc phiên bản ${VERSION}.`);
  return env;
}

const newer = (a, b) => (a || '') >= (b || '');

function mergeById(cur = [], inc = [], stamp) {
  const out = new Map(cur.map((x) => [x.id, x]));
  const st = { added: 0, updated: 0, kept: 0 };
  for (const x of inc) {
    const mine = out.get(x.id);
    if (!mine) { out.set(x.id, x); st.added++; }
    else if (stamp(x) > stamp(mine)) { out.set(x.id, x); st.updated++; }
    else st.kept++;
  }
  return { value: [...out.values()], stats: st };
}

function mergeMap(cur = {}, inc = {}, stamp, join = (a, b) => b) {
  const out = { ...cur };
  const st = { added: 0, updated: 0, kept: 0 };
  for (const [k, x] of Object.entries(inc)) {
    const mine = out[k];
    if (!mine) { out[k] = x; st.added++; }
    else if (stamp(x) > stamp(mine)) { out[k] = join(mine, x); st.updated++; }
    else st.kept++;
  }
  return { value: out, stats: st };
}

/** Merge `inc` into `cur`; newer wins per item; items only on one side are kept. */
export function mergeData(cur, inc) {
  const stats = {};
  const data = { ...cur };
  if (inc.notes) ({ value: data.notes, stats: stats.notes } = mergeById(cur.notes, inc.notes, (n) => n.updatedAt || ''));
  if (inc.attempts) {
    ({ value: data.attempts, stats: stats.attempts } = mergeMap(cur.attempts, inc.attempts, (a) => a.updatedAt || '',
      (mine, x) => ({ ...x, opened: { ...mine.opened, ...x.opened } })));
  }
  if (inc.cards) ({ value: data.cards, stats: stats.cards } = mergeMap(cur.cards, inc.cards, (c) => c.reviewedAt || ''));
  if (inc.highlights) ({ value: data.highlights, stats: stats.highlights } = mergeMap(cur.highlights, inc.highlights, (h) => h.updatedAt || ''));
  if (inc.progress) {
    // Marking a chapter read is additive; the later date wins. (Un-reading does not travel.)
    const r = mergeMap(cur.progress?.read, inc.progress.read, (d) => d || '', (a, b) => b);
    data.progress = { ...cur.progress, read: r.value };
    stats.progress = r.stats;
  }
  if (inc.log) {
    const key = (x) => `${x.id}|${x.at}`;
    const seen = new Set((cur.log || []).map(key));
    const add = inc.log.filter((x) => !seen.has(key(x)));
    data.log = [...(cur.log || []), ...add].sort((a, b) => a.at.localeCompare(b.at));
    stats.log = { added: add.length, updated: 0, kept: inc.log.length - add.length };
  }
  if (inc.settings) {
    const take = !cur.settings || (inc.settings.updatedAt || '') > (cur.settings.updatedAt || '');
    data.settings = take ? { ...cur.settings, ...inc.settings } : cur.settings;
    stats.settings = { added: 0, updated: take && cur.settings ? 1 : 0, kept: take ? 0 : 1 };
  }
  return { data, stats };
}

/** Notes as Markdown, for pasting into 02-Microeconomics/notes/. `titles` maps page -> label. */
export function notesMarkdown(notes, titles = {}) {
  const by = new Map();
  for (const n of [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) (by.get(n.page) || by.set(n.page, []).get(n.page)).push(n);
  let out = '# Ghi chú Micro K14\n';
  for (const [page, list] of by) {
    out += `\n## ${titles[page] || page}\n`;
    for (const n of list) {
      if (n.quote) out += `\n> ${n.quote.replace(/\n+/g, ' ')}\n`;
      out += `\n${n.body.trim()}\n`;
      if (n.src) out += `\n_Nguồn: ${n.src}_\n`;
    }
  }
  return out;
}
