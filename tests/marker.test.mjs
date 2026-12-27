// Highlighter ranges, translation parsing, and highlight backup merge. Pure logic, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paint, hash, parseGoogle, toHtml, toPlain, COLORS } from '../js/marker.js';
import { mergeData, KINDS } from '../js/backup.js';

test('paint: add, recolour part, erase the middle, merge same-colour neighbours', () => {
  let r = paint([], 5, 10, 'y');
  assert.deepEqual(r, [{ s: 5, e: 10, c: 'y' }]);
  r = paint(r, 10, 14, 'y');
  assert.deepEqual(r, [{ s: 5, e: 14, c: 'y' }], 'touching ranges of one colour merge');
  r = paint(r, 8, 11, 'g');
  assert.deepEqual(r, [{ s: 5, e: 8, c: 'y' }, { s: 8, e: 11, c: 'g' }, { s: 11, e: 14, c: 'y' }]);
  r = paint(r, 7, 12, null);
  assert.deepEqual(r, [{ s: 5, e: 7, c: 'y' }, { s: 12, e: 14, c: 'y' }]);
  assert.deepEqual(paint(r, 0, 100, null), []);
  assert.deepEqual(paint(r, 3, 3, 'b'), r, 'empty span changes nothing');
  assert.deepEqual(paint([{ s: 0, e: 4, c: 'p' }], 1, 2, 'p'), [{ s: 0, e: 4, c: 'p' }]);
});

test('paint keeps ranges sorted and disjoint for random edits', () => {
  let r = [];
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const s = rnd(60), e = s + rnd(20);
    r = paint(r, s, e, rnd(6) ? COLORS[rnd(5)][0] : null);
    for (let k = 0; k < r.length; k++) {
      assert.ok(r[k].e > r[k].s);
      if (k) { assert.ok(r[k].s >= r[k - 1].e); if (r[k].s === r[k - 1].e) assert.notEqual(r[k].c, r[k - 1].c); }
    }
  }
});

test('hash is stable and short', () => {
  assert.equal(hash('abc'), hash('abc'));
  assert.notEqual(hash('abc'), hash('abd'));
  assert.match(hash('x'.repeat(5000)), /^[0-9a-z]{1,7}$/);
});

test('Google answer: segments joined, formulas restored as tokens, plain text keeps TeX', () => {
  const json = [[['Người tiêu dùng tối đa hóa {0}. ', 'The consumer maximizes {0}. ', null], ['Khi đó { 1 } giảm.\nDòng hai.', 'Then {1} falls.\nLine two.', null]], null, 'en'];
  const out = parseGoogle(json);
  assert.equal(out.lang, 'en');
  assert.equal(out.text, 'Người tiêu dùng tối đa hóa {0}. Khi đó { 1 } giảm.\nDòng hai.');
  const html = toHtml(out.text, ['u(x,y)', 'p_x'], (t) => `<M>${t}</M>`);
  assert.equal(html, '<p>Người tiêu dùng tối đa hóa <M>u(x,y)</M>. Khi đó <M>p_x</M> giảm.</p><p>Dòng hai.</p>');
  assert.equal(toPlain(out.text, ['u(x,y)', 'p_x']), 'Người tiêu dùng tối đa hóa $u(x,y)$. Khi đó $p_x$ giảm.\nDòng hai.');
  assert.equal(toHtml('a < b {9}', [], (t) => t), '<p>a &lt; b {9}</p>', 'escapes text, leaves unknown tokens');
  assert.deepEqual(parseGoogle(null), { text: '', lang: '' });
});

test('highlights travel in backups; an erased highlight stays erased after importing an older file', () => {
  assert.ok(KINDS.includes('highlights'));
  const old = { highlights: { 'ch01|a:1': { ranges: [{ s: 0, e: 5, c: 'y' }], sig: 'q', updatedAt: '2026-12-20T00:00:00Z' } } };
  const now = { highlights: { 'ch01|a:1': { ranges: [], sig: 'q', updatedAt: '2026-12-27T00:00:00Z' }, 'ch02|b:2': { ranges: [{ s: 1, e: 2, c: 'g' }], sig: 'r', updatedAt: '2026-12-27T00:00:00Z' } } };
  const { data, stats } = mergeData(now, old);
  assert.deepEqual(data.highlights['ch01|a:1'].ranges, []);
  assert.deepEqual(stats.highlights, { added: 0, updated: 0, kept: 1 });
  const back = mergeData(old, now);
  assert.deepEqual(back.data.highlights, now.highlights, 'newer side wins, new blocks added');
});
