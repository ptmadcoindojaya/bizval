/**
 * Client-side SHA-256 hashing utilities using Web Crypto API.
 * 100% browser-local — zero external servers or cloud dependencies.
 */

export function generateSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateId(prefix = 'id'): string {
  const rand = generateSalt(6);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const effectiveSalt = salt ?? generateSalt(16);
  const hash = await sha256Hex(`${effectiveSalt}:${password}`);
  return { hash, salt: effectiveSalt };
}

export async function verifyPassword(password: string, storedHash: string, storedSalt: string): Promise<boolean> {
  const computed = await sha256Hex(`${storedSalt}:${password}`);
  return computed === storedHash;
}
