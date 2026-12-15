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
