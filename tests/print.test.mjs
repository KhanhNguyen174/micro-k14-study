import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('print stylesheet is linked and removes app chrome without forcing practice answers open', async () => {
  const [html, css] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../css/print.css', import.meta.url), 'utf8'),
  ]);
  assert.match(html, /href="\.\/css\/print\.css" media="print"/);
  assert.match(css, /\.topbar,\s*\.nav,\s*\.tabbar,\s*\.drawer/);
  assert.match(css, /\.rung:not\(\.open\)/);
  assert.doesNotMatch(css, /details\[open\]/);
});
