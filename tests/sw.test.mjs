import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('offline worker caches only the encrypted content bundle and the app shell', async () => {
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /'\.\/content\.enc'/);
  assert.doesNotMatch(sw, /content\/(?:chapters|problems|manifest)/);
  assert.match(sw, /url\.pathname\.includes\('\/content\/'\)/);
  assert.match(sw, /cache\.addAll\(SHELL\)/);
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /url\.origin !== self\.location\.origin/);
  assert.match(sw, /KaTeX_Main-Regular\.woff2/);

  const block = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
  const entries = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const rel of entries) {
    const target = new URL(`../${rel === './' ? 'index.html' : rel.slice(2)}`, import.meta.url);
    assert.ok(existsSync(target), `missing SHELL entry: ${rel}`);
  }
});

test('every script and stylesheet of the app is in the offline shell', async () => {
  const { readdir } = await import('node:fs/promises');
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const walk = async (dir) => (await readdir(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true }))
    .flatMap((e) => (e.isDirectory() ? [walk(`${dir}/${e.name}`)] : [`${dir}/${e.name}`]));
  const flat = async (dir) => (await Promise.all(await walk(dir))).flat(Infinity);
  for (const f of [...await flat('js'), ...await flat('css')]) {
    if (!/\.(js|css)$/.test(f)) continue;
    assert.ok(sw.includes(`'./${f}'`), `sw.js SHELL is missing ./${f}`);
  }
});
