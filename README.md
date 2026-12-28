# Micro K14 study site

This is the website I built to study Advanced Microeconomics, taught by Dr. My Dam (Université Paris-Saclay) in the CASED K14 program.

Static study site for an Advanced Microeconomics revision pack: chapters with KaTeX math,
interactive labs, practice problems with a hint ladder, and personal notes kept in the browser.

The learning content is **not in this repository in plain form**. It is published only as
`content.enc` (AES-GCM 256, key from PBKDF2-SHA256 with 600,000 iterations). Readers enter a
passphrase each visit; the decrypted content stays in memory.

## Layout

| Path | What |
|---|---|
| `index.html`, `css/`, `js/` | The app: vanilla ES modules, no framework, no bundler |
| `js/loader.js` | The only place that reads content (plain files in development, `content.enc` when published) |
| `js/crypto.js` | Encrypt/decrypt, shared by the browser and Node |
| `js/models/` | Pure economic models, unit-tested |
| `tools/build.mjs` | Pack Markdown → `content/` (math extracted before markdown-it, every block keeps its source file:line) |
| `tools/pack-fixes.mjs` | Explicit repairs for formulas that lost their delimiters in the pack |
| `tools/encrypt.mjs` | `content/` → `content.enc` |
| `vendor/katex/`, `fonts/` | Self-hosted KaTeX and fonts (copied by `tools/vendor.mjs`) |
| `tests/` | `node --test` |

`content/`, `content.dev.enc` and `tools/local.config.json` are gitignored.

## Develop

```bash
npm install
npm run vendor          # copy KaTeX and fonts into the repo
npm run build           # needs the pack path: --pack <dir> or tools/local.config.json
npm test
python3 -m http.server 8766 --bind 127.0.0.1
```

On `localhost` the app reads `content/` directly. Add `?src=enc` to test the encrypted path
(`&enc=content.dev.enc` for a local test file).

## Publish the encrypted bundle

```bash
read -s MK14_PASSPHRASE && export MK14_PASSPHRASE   # never put it in a file or a command line
npm run build && npm run encrypt
git ls-files | grep -E '^content/' && echo "STOP: plain content tracked"
```

## Limits

A weak passphrase can be guessed offline. Anyone who downloaded an older `content.enc` can still
open it with the old passphrase. Anyone with the passphrase can copy the content.
