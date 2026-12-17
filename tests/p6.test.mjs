// P6: Leitner boxes, backup/merge. Pure logic, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTERVALS, addDays, isDue, review, summarize, ymd } from '../js/srs.js';
import { makeExport, parseExport, mergeData, notesMarkdown } from '../js/backup.js';

const at = (s) => new Date(`${s}T09:00:00`);

test('Leitner: right moves up a box with 1,2,4,8,16 day gaps; wrong returns to box 1', () => {
  assert.deepEqual(INTERVALS, [1, 2, 4, 8, 16]);
  let s; const days = [];
  for (let i = 0; i < 6; i++) { s = review(s, true, at('2026-12-20')); days.push([s.box, s.due]); }
  assert.deepEqual(days, [[2, '2026-12-22'], [3, '2026-12-24'], [4, '2026-12-28'], [5, '2027-01-05'], [5, '2027-01-05'], [5, '2027-01-05']]);
  const w = review(s, false, at('2026-12-20'));
  assert.equal(w.box, 1); assert.equal(w.due, '2026-12-21');
});

test('Leitner: due logic and month/year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-02-28', 1), '2027-03-01');
  assert.ok(isDue(undefined, '2026-12-20'), 'unseen card is due');
  assert.ok(isDue({ box: 2, due: '2026-12-20' }, '2026-12-20'));
  assert.ok(!isDue({ box: 2, due: '2026-12-21' }, '2026-12-20'));
  assert.equal(ymd(new Date(2026, 0, 5)), '2026-01-05');
  const sum = summarize({ a: { box: 3, due: '2026-12-30' }, b: { box: 1, due: '2026-12-19' } }, ['a', 'b', 'c'], '2026-12-20');
  assert.deepEqual(sum, { boxes: [1, 1, 0, 1, 0, 0], due: 2, total: 3 });
});

const A = () => ({
  notes: [{ id: 'n1', page: 'ch01', blockId: 'b', body: 'old', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }],
  progress: { read: { ch00: '2026-12-02T00:00:00Z' } },
  attempts: { P01: { text: 'mine', updatedAt: '2026-12-03T00:00:00Z', opened: { 1: 'x' } } },
  log: [{ id: 'P01', grade: 'wrong', tags: [], at: '2026-12-03T01:00:00Z' }],
  cards: { c1: { box: 2, due: '2026-12-10', reviewedAt: '2026-12-08T00:00:00Z' } },
  settings: { examDate: '2027-01-10', updatedAt: '2026-12-05T00:00:00Z' },
});
const B = () => ({
  notes: [{ id: 'n1', page: 'ch01', blockId: 'b', body: 'new', createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z' },
    { id: 'n2', page: 'ch02', blockId: 'c', body: 'other', createdAt: '2026-12-09T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z' }],
  progress: { read: { ch00: '2026-12-01T00:00:00Z', ch01: '2026-12-09T00:00:00Z' } },
  attempts: { P01: { text: 'theirs', updatedAt: '2026-12-01T00:00:00Z', opened: { 2: 'y' } } },
  log: [{ id: 'P01', grade: 'wrong', tags: [], at: '2026-12-03T01:00:00Z' }, { id: 'P02', grade: 'right', tags: [], at: '2026-12-04T01:00:00Z' }],
  cards: { c1: { box: 4, due: '2026-12-20', reviewedAt: '2026-12-09T00:00:00Z' }, c2: { box: 1, due: '2026-12-10', reviewedAt: '2026-12-09T00:00:00Z' } },
  settings: { examDate: '2027-01-20', updatedAt: '2026-12-01T00:00:00Z' },
});

test('backup: export envelope round-trips and rejects foreign or future files', () => {
  const env = makeExport(A(), 'Khanh', new Date('2026-12-17T00:00:00Z'));
  assert.deepEqual(parseExport(JSON.stringify(env)), env);
  assert.throws(() => parseExport('nope'), /JSON/);
  assert.throws(() => parseExport('{"app":"other","data":{}}'), /Micro K14/);
  assert.throws(() => parseExport(JSON.stringify({ ...env, version: 2 })), /phiên bản 2/);
});

test('merge: newer wins per item, nothing is dropped, importing twice changes nothing', () => {
  const { data, stats } = mergeData(A(), B());
  assert.equal(data.notes.find((n) => n.id === 'n1').body, 'new');
  assert.equal(data.notes.length, 2);
  assert.deepEqual(stats.notes, { added: 1, updated: 1, kept: 0 });
  assert.equal(data.attempts.P01.text, 'mine', 'older incoming attempt loses');
  assert.deepEqual(Object.keys(data.attempts.P01.opened).sort(), ['1'], 'kept side unchanged');
  assert.equal(data.progress.read.ch00, '2026-12-02T00:00:00Z');
  assert.ok(data.progress.read.ch01);
  assert.equal(data.log.length, 2);
  assert.equal(data.cards.c1.box, 4, 'later review wins');
  assert.ok(data.cards.c2);
  assert.equal(data.settings.examDate, '2027-01-10', 'newer setting stays');
  const again = mergeData(data, B());
  assert.deepEqual(again.data, data);
});

test('merge into empty equals the import (move to a new device)', () => {
  const { data } = mergeData({}, A());
  assert.deepEqual(data, A());
});

test('notes export as Markdown grouped by page with quote and source', () => {
  const md = notesMarkdown([{ id: '1', page: 'ch01', quote: 'a quote', body: 'my note', src: 'x.md:1-2', createdAt: '2026-12-01' }], { ch01: 'Chương 1' });
  assert.match(md, /## Chương 1/); assert.match(md, /> a quote/); assert.match(md, /my note/); assert.match(md, /x\.md:1-2/);
});
