// The database never holds a password. The device turns it into a key (src/lib/passwordKey.ts), and only a
// salted SHA-256 of that key is stored, as: sha256$<salt>$<hash>

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(text: string): Promise<string> {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

export const isPasswordKey = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

export async function hashPasswordKey(key: string): Promise<string> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return `sha256$${salt}$${await sha256(salt + key)}`;
}

export async function verifyPasswordKey(key: string, stored: string): Promise<boolean> {
  const [scheme, salt, expected] = stored.split('$');
  if (scheme !== 'sha256' || !salt || !expected) return false;
  const actual = await sha256(salt + key);
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export const newSessionToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
export const hashToken = sha256;
