// Pack content/ into one encrypted file (mode B).
//   node tools/encrypt.mjs --keep-users <account> [--out content.enc]
//     normal update: asks for that account's password (hidden) and keeps every account as it is.
//   MK14_USERS='{"name":"password"}' node tools/encrypt.mjs     (re)creates the accounts.
//   MK14_PASSPHRASE=... node tools/encrypt.mjs                  old single-password format.
// Passwords come from the prompt or the environment only: never from a file or argument,
// never printed. Use `read -s MK14_PASSPHRASE; export MK14_PASSPHRASE` in the shell.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptBundle, encryptBundleMulti, updateBundleMulti } from '../js/crypto.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function collect(dir) {
  const files = {};
  const walk = (d) => {
    for (const f of readdirSync(d).sort()) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else {
        const rel = relative(dir, p).split('\\').join('/');
        const text = readFileSync(p, 'utf8');
        files[rel] = rel.endsWith('.json') ? JSON.parse(text) : text;
      }
    }
  };
  walk(dir);
  return { app: 'mk14', files };
}

function askHidden(label) {
  return new Promise((done, fail) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return fail(new Error('run this in a terminal: the password is typed at a prompt.'));
    let s = '';
    stdout.write(label);
    stdin.setRawMode(true); stdin.setEncoding('utf8'); stdin.resume();
    stdin.on('data', function on(chunk) {
      for (const c of chunk.replace(/\x1b\[20[01]~/g, '')) {
        if (c === '\r' || c === '\n' || c === '\u0003') {
          stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); stdout.write('\n');
          return c === '\u0003' ? fail(new Error('cancelled.')) : done(s);
        }
        s = c === '\u007f' ? s.slice(0, -1) : s + c;
      }
    });
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--out');
  const out = resolve(ROOT, i >= 0 ? args[i + 1] : 'content.enc');
  const usersJson = process.env.MK14_USERS;
  const pass = process.env.MK14_PASSPHRASE;
  const k = args.indexOf('--keep-users');
  const account = k >= 0 ? args[k + 1] : null;
  if (k >= 0 && !account) { console.error('encrypt: --keep-users needs an account name.'); process.exit(1); }
  if (!account && !usersJson && !pass) { console.error('encrypt: set MK14_USERS or MK14_PASSPHRASE in the environment.'); process.exit(1); }
  if (!account && pass && pass.length < 16) { console.error('encrypt: passphrase too short (use 5+ random words).'); process.exit(1); }
  const src = join(ROOT, 'content');
  if (!existsSync(join(src, 'manifest.json'))) { console.error('encrypt: run the build first (content/ missing).'); process.exit(1); }
  const bundle = collect(src);
  let env;
  if (account) {
    try {
      const old = JSON.parse(readFileSync(out, 'utf8'));
      env = await updateBundleMulti(bundle, old, await askHidden(`Password for ${account} (hidden): `), account);
    } catch (e) {
      console.error(`encrypt: ${e.name === 'BadPassword' ? 'wrong account or password' : e.message} Nothing was changed.`);
      process.exit(1);
    }
  } else env = usersJson
    ? await encryptBundleMulti(bundle, JSON.parse(usersJson))
    : await encryptBundle(bundle, pass);
  env.cacheVersion = bundle.files['manifest.json'].cacheVersion; // not secret: lets the service worker version the file
  writeFileSync(out, JSON.stringify(env));
  console.log(`encrypt: ${Object.keys(bundle.files).length} files -> ${relative(ROOT, out)} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
}
