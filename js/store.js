// Personal data in localStorage, versioned: mk14.v1.<profile>.<kind>.
// Content is never stored here (mode B keeps decrypted content in memory only).
const V = 'mk14.v1';
const PROFILE_KEY = 'mk14.profile';

const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
export const profile = () => safe(() => localStorage.getItem(PROFILE_KEY), null) || 'main';
const key = (kind) => `${V}.${profile()}.${kind}`;

export function read(kind, fallback) {
  const raw = safe(() => localStorage.getItem(key(kind)), null);
  if (raw == null) return fallback;
  return safe(() => JSON.parse(raw), fallback);
}
export function write(kind, value) {
  try { localStorage.setItem(key(kind), JSON.stringify(value)); return true; }
  catch { return false; } // quota or private mode: caller shows a message
}

const listeners = new Set();
export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = (kind) => listeners.forEach((fn) => fn(kind));

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);

// ---- notes: {id, page, blockId, quote, src, body, createdAt, updatedAt}
export const notes = {
  all: () => read('notes', []),
  forPage: (page) => notes.all().filter((n) => n.page === page),
  add(n) {
    const now = new Date().toISOString();
    const note = { id: uid(), createdAt: now, updatedAt: now, ...n };
    const list = notes.all(); list.push(note);
    if (!write('notes', list)) return null;
    emit('notes'); return note;
  },
  update(id, body) {
    const list = notes.all();
    const n = list.find((x) => x.id === id); if (!n) return false;
    n.body = body; n.updatedAt = new Date().toISOString();
    const ok = write('notes', list); emit('notes'); return ok;
  },
  remove(id) {
    const ok = write('notes', notes.all().filter((x) => x.id !== id)); emit('notes'); return ok;
  },
};

// ---- reading progress: {read: {page: isoDate}}
export const progress = {
  get: () => read('progress', { read: {} }),
  isRead: (page) => !!progress.get().read[page],
  setRead(page, on) {
    const p = progress.get();
    if (on) p.read[page] = new Date().toISOString(); else delete p.read[page];
    write('progress', p); emit('progress');
  },
};

// ---- practice attempts: {[problemId]: {text, updatedAt, opened: {[rung]: isoDate}}}
export const attempts = {
  all: () => read('attempts', {}),
  get: (id) => read('attempts', {})[id] || { text: '', opened: {} },
  save(id, patch) {
    const all = read('attempts', {});
    all[id] = { ...attempts.get(id), ...patch, updatedAt: new Date().toISOString() };
    return write('attempts', all);
  },
};

// ---- practice log: [{id, base, chapter, grade: 'right'|'close'|'wrong', tags: [], at}]
export const practiceLog = {
  all: () => read('log', []),
  add(entry) {
    const list = practiceLog.all();
    list.push({ ...entry, at: new Date().toISOString() });
    const ok = write('log', list); emit('log'); return ok;
  },
};

// ---- current exam session (survives reload): {startedAt, minutes, items: [{id, seed}], submitted}
export const examState = {
  get: () => read('exam', null),
  set: (v) => write('exam', v),
  clear: () => { try { localStorage.removeItem(`${V}.${profile()}.exam`); } catch {} },
};

// ---- flashcards (Leitner): {[cardId]: {box, due: 'YYYY-MM-DD', reviewedAt}}
export const cards = {
  all: () => read('cards', {}),
  set(id, state) { const all = cards.all(); all[id] = state; const ok = write('cards', all); emit('cards'); return ok; },
};

// ---- highlighter: {"page|blockId": {ranges: [{s, e, c}], sig, updatedAt}}; empty ranges = erased
export const highlights = {
  all: () => read('highlights', {}),
  get: (key) => highlights.all()[key],
  set(key, rec) { const all = highlights.all(); all[key] = rec; const ok = write('highlights', all); emit('highlights'); return ok; },
};

// ---- settings: {examDate: 'YYYY-MM-DD', updatedAt}
export const settings = {
  get: () => read('settings', {}),
  set(patch) { const ok = write('settings', { ...settings.get(), ...patch, updatedAt: new Date().toISOString() }); emit('settings'); return ok; },
};

// ---- backup: every personal kind of the current profile, and its replacement
const BACKUP_KINDS = ['notes', 'progress', 'attempts', 'log', 'cards', 'settings', 'highlights'];
export const snapshot = () => Object.fromEntries(BACKUP_KINDS.map((k) => [k, read(k, undefined)]).filter(([, v]) => v !== undefined));
export function restore(data) {
  let ok = true;
  for (const k of BACKUP_KINDS) if (data[k] !== undefined) ok = write(k, data[k]) && ok;
  emit('all');
  return ok;
}

// ---- profiles share one browser: switching only changes the key prefix
export const profiles = () => {
  const found = new Set([profile()]);
  try { for (let i = 0; i < localStorage.length; i++) { const m = localStorage.key(i).match(/^mk14\.v1\.([^.]+)\./); if (m) found.add(m[1]); } } catch {}
  return [...found].sort();
};
export function setProfile(name) {
  const clean = name.trim().replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 24);
  if (!clean) return false;
  try { localStorage.setItem(PROFILE_KEY, clean); return true; } catch { return false; }
}
