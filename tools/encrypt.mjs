// Pack content/ into one encrypted file (mode B).
//   MK14_PASSPHRASE=... node tools/encrypt.mjs [--out content.enc]
// The passphrase is read from the environment only: never from a file or argument,
// never printed. Use `read -s MK14_PASSPHRASE; export MK14_PASSPHRASE` in the shell.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptBundle, encryptBundleMulti } from '../js/crypto.js';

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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const i = args.indexOf('--out');
  const out = resolve(ROOT, i >= 0 ? args[i + 1] : 'content.enc');
  const usersJson = process.env.MK14_USERS;
  const pass = process.env.MK14_PASSPHRASE;
  if (!usersJson && !pass) { console.error('encrypt: set MK14_USERS or MK14_PASSPHRASE in the environment.'); process.exit(1); }
  if (pass && pass.length < 16) { console.error('encrypt: passphrase too short (use 5+ random words).'); process.exit(1); }
  const src = join(ROOT, 'content');
  if (!existsSync(join(src, 'manifest.json'))) { console.error('encrypt: run the build first (content/ missing).'); process.exit(1); }
  const bundle = collect(src);
  const env = usersJson
    ? await encryptBundleMulti(bundle, JSON.parse(usersJson))
    : await encryptBundle(bundle, pass);
  env.cacheVersion = bundle.files['manifest.json'].cacheVersion; // not secret: lets the service worker version the file
  writeFileSync(out, JSON.stringify(env));
  console.log(`encrypt: ${Object.keys(bundle.files).length} files -> ${relative(ROOT, out)} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
}
