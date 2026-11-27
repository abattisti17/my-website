#!/usr/bin/env node
/**
 * Edit the password-protected gift list at /gifts (public/gifts/index.html).
 *
 * The list is stored encrypted inside the page, so the plain text never goes
 * into this public repo. To update it:
 *
 *   GIFTS_PASSWORD=yourpassword node scripts/gifts.js decrypt gifts.json
 *   (edit gifts.json)
 *   GIFTS_PASSWORD=yourpassword node scripts/gifts.js encrypt gifts.json
 *   rm gifts.json
 *
 * gifts.json format (all fields documented in GIFTS.md):
 *   { "title": "...", "intro": "...", "feelings": [...], "updated": "...",
 *     "items": [ { "name": "...", "note": "...", "price": "...", "link": "https://...", "image": "https://..." } ] }
 *
 * To change the password, decrypt with the old one and encrypt with the new one.
 * gifts.json is gitignored. Never commit it.
 */
const fs = require('fs');
const path = require('path');
const { webcrypto: crypto } = require('crypto');

const PAGE = path.join(__dirname, '..', 'public', 'gifts', 'index.html');
const START = '<!-- GIFTS-PAYLOAD-START -->';
const END = '<!-- GIFTS-PAYLOAD-END -->';
const ITER = 600000;

const [cmd, file = 'gifts.json'] = process.argv.slice(2);
const password = process.env.GIFTS_PASSWORD;
if (!['encrypt', 'decrypt'].includes(cmd) || !password) {
  console.error('Usage: GIFTS_PASSWORD=... node scripts/gifts.js encrypt|decrypt [gifts.json]');
  process.exit(1);
}

const b64 = (buf) => Buffer.from(buf).toString('base64');
const unb64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));

async function deriveKey(salt, iter, usage) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

function readPage() {
  const html = fs.readFileSync(PAGE, 'utf8');
  const a = html.indexOf(START);
  const b = html.indexOf(END);
  if (a < 0 || b < 0) throw new Error('Payload markers not found in ' + PAGE);
  return { html, a, b };
}

async function encrypt() {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(salt, ITER, 'encrypt');
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(data)));
  const payload = JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(ct) });
  const { html, a, b } = readPage();
  const block = `${START}\n<script type="application/json" id="payload">${payload}</script>\n`;
  fs.writeFileSync(PAGE, html.slice(0, a) + block + html.slice(b));
  console.log(`Encrypted ${data.items.length} items into public/gifts/index.html`);
}

async function decrypt() {
  const { html, a, b } = readPage();
  const json = html.slice(a, b).match(/<script[^>]*id="payload"[^>]*>([\s\S]*?)<\/script>/)[1];
  const p = JSON.parse(json);
  if (!p.data) throw new Error('The page has no list yet. Write gifts.json and run encrypt.');
  const key = await deriveKey(unb64(p.salt), p.iter, 'decrypt');
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv) }, key, unb64(p.data));
  } catch (e) {
    throw new Error('Wrong password.');
  }
  fs.writeFileSync(file, JSON.stringify(JSON.parse(new TextDecoder().decode(plain)), null, 2) + '\n');
  console.log(`Decrypted list to ${file}. Remember not to commit it.`);
}

(cmd === 'encrypt' ? encrypt : decrypt)().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
