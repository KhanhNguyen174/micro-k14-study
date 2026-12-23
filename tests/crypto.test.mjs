import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encryptBundle, encryptBundleMulti, updateBundleMulti, decryptBundle, BadPassword, MIN_ITER } from '../js/crypto.js';

const bundle = {
  app: 'mk14',
  files: {
    'chapters/01.json': { title: '01 — Consumers and demand: from preferences to responses', html: '<span class="m">x^*=\\frac{a}{a+b}</span>' },
    'figures/a.svg': '<svg xmlns="http://www.w3.org/2000/svg"><title>Two ways to compensate the same price rise</title></svg>',
  },
};
const PASS = 'test only correct horse battery staple';

test('encrypt then decrypt returns the same content', async () => {
  const env = await encryptBundle(bundle, PASS);
  assert.deepEqual(await decryptBundle(env, PASS), bundle);
});

test('wrong passphrase is rejected', async () => {
  const env = await encryptBundle(bundle, PASS);
  await assert.rejects(decryptBundle(env, PASS + 'x'), BadPassword);
});

test('tampered ciphertext is rejected', async () => {
  const env = await encryptBundle(bundle, PASS);
  const ct = Buffer.from(env.ct, 'base64');
  ct[5] ^= 1;
  await assert.rejects(decryptBundle({ ...env, ct: ct.toString('base64') }, PASS), BadPassword);
});

test('two encryptions with the same passphrase differ in salt, iv and ct', async () => {
  const a = await encryptBundle(bundle, PASS);
  const b = await encryptBundle(bundle, PASS);
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.iv, b.iv);
  assert.notEqual(a.ct, b.ct);
  assert.equal(Buffer.from(a.salt, 'base64').length, 16);
  assert.equal(Buffer.from(a.iv, 'base64').length, 12);
  assert.ok(a.iter >= MIN_ITER && a.iter >= 600000);
});

test('envelope contains no plaintext title', async () => {
  const s = JSON.stringify(await encryptBundle(bundle, PASS));
  for (const needle of ['Consumers and demand', 'compensate', 'frac', 'mk14', 'chapters/']) {
    assert.ok(!s.includes(needle), `found "${needle}" in envelope`);
  }
});

test('weak settings are refused', async () => {
  await assert.rejects(encryptBundle(bundle, PASS, 1000), /iterations/);
  const env = await encryptBundle(bundle, PASS);
  await assert.rejects(decryptBundle({ ...env, iter: 1000 }, PASS), /UNSUPPORTED_FORMAT/);
});

test('multi-user v2: each account decrypts with its own password and rejects others', async () => {
  const accounts = { thuydang: 'alpha-pass-1', khanhnguyen: 'beta-pass-2' };
  const env = await encryptBundleMulti(bundle, accounts);
  assert.equal(env.v, 2);
  assert.deepEqual(await decryptBundle(env, 'alpha-pass-1', 'ThuyDang'), bundle);
  assert.deepEqual(await decryptBundle(env, 'beta-pass-2', 'khanhnguyen'), bundle);
  await assert.rejects(decryptBundle(env, 'beta-pass-2', 'thuydang'), BadPassword);
  await assert.rejects(decryptBundle(env, 'alpha-pass-1', 'unknown'), BadPassword);
  const s = JSON.stringify(env);
  for (const needle of ['alpha-pass-1', 'beta-pass-2', 'Consumers and demand']) {
    assert.ok(!s.includes(needle), `found "${needle}" in v2 envelope`);
  }
});

test('content update with one password keeps every account and uses a fresh iv', async () => {
  const env = await encryptBundleMulti({ app: 'mk14', files: {} }, { thuydang: 'alpha-pass-1', khanhnguyen: 'beta-pass-2' });
  await assert.rejects(updateBundleMulti(bundle, env, 'alpha-pass-1', 'khanhnguyen'), BadPassword);
  const next = await updateBundleMulti(bundle, env, 'beta-pass-2', 'khanhnguyen');
  assert.deepEqual(next.users, env.users);
  assert.notEqual(next.iv, env.iv);
  assert.deepEqual(await decryptBundle(next, 'alpha-pass-1', 'thuydang'), bundle);
  assert.deepEqual(await decryptBundle(next, 'beta-pass-2', 'khanhnguyen'), bundle);
});
