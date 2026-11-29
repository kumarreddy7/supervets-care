// Seals the clinic import file with a passphrase so it can be served from a public site.
// Usage: CLINIC_PASSPHRASE=... node scripts/seal_clinic.mjs <clinic-import.json> <out/clinic.enc>
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const [src, out] = process.argv.slice(2);
const pass = process.env.CLINIC_PASSPHRASE;
if (!src || !out || !pass) { console.error('Usage: CLINIC_PASSPHRASE=... node scripts/seal_clinic.mjs <in.json> <out.enc>'); process.exit(1); }
if (pass.length < 16) { console.error('Use a passphrase of at least 16 characters'); process.exit(1); }

const iter = 600000;
const data = JSON.parse(readFileSync(src, 'utf8'));
const { source, exportedAt, ...records } = data; void source; void exportedAt;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(records))));
const b64 = u => Buffer.from(u).toString('base64');
writeFileSync(out, JSON.stringify({ v: 1, iter, salt: b64(salt), iv: b64(iv), data: b64(sealed) }));
console.log(`Sealed ${records.clients.length} clients, ${records.pets.length} pets into ${out}`);
