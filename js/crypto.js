// Mode B content encryption. Shared by the browser (unlock.js) and Node (encrypt.mjs, tests):
// both have WebCrypto, CompressionStream and atob/btoa, so the tested path is the real one.
// Envelope: {v:1, kdf:"PBKDF2-SHA256", iter, salt, iv, ct} (base64). Payload: gzip(JSON).

export const MIN_ITER = 600_000;
const te = new TextEncoder();
const td = new TextDecoder();

function toB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function through(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

async function deriveKey(pass, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function encryptBundle(obj, pass, iter = MIN_ITER) {
  if (!pass) throw new Error('missing passphrase');
  if (iter < MIN_ITER) throw new Error(`iterations below ${MIN_ITER}`);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt, iter);
  const plain = await through(te.encode(JSON.stringify(obj)), new CompressionStream('gzip'));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  return { v: 1, kdf: 'PBKDF2-SHA256', iter, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) };
}

export class BadPassword extends Error {
  constructor() { super('BAD_PASSWORD'); this.name = 'BadPassword'; }
}

export async function decryptBundle(env, pass) {
  if (!env || env.v !== 1 || env.kdf !== 'PBKDF2-SHA256' || !(env.iter >= MIN_ITER)) throw new Error('UNSUPPORTED_FORMAT');
  const key = await deriveKey(pass, fromB64(env.salt), env.iter);
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, key, fromB64(env.ct));
  } catch {
    throw new BadPassword(); // AES-GCM authentication failed: wrong passphrase or tampered file
  }
  const json = await through(new Uint8Array(plain), new DecompressionStream('gzip'));
  return JSON.parse(td.decode(json));
}
