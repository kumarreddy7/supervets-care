/** Passphrase-locked storage for clinic records (AES-GCM, key from PBKDF2-SHA256). */
export interface Sealed { v: 1; iter: number; salt: string; iv: string; data: string }

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function deriveKey(pass: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Returns the parsed contents and a key that can seal later changes, or throws if the passphrase is wrong. */
export async function unseal<T>(box: Sealed, pass: string): Promise<{ value: T; key: CryptoKey }> {
  const key = await deriveKey(pass, unb64(box.salt), box.iter);
  let plain: ArrayBuffer;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) as BufferSource }, key, unb64(box.data) as BufferSource); }
  catch { throw new Error('That passphrase is not right'); }
  return { value: JSON.parse(dec.decode(plain)), key };
}

export async function seal(value: unknown, key: CryptoKey, salt: string, iter: number): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { v: 1, iter, salt, iv: b64(iv), data: b64(new Uint8Array(data)) };
}
