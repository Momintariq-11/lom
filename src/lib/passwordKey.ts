const ITERATIONS = 600_000;

/**
 * Turns a typed password into the key sent to the server, so the password itself never leaves this device.
 * The slow step runs here because the server's free plan allows only 10 ms of work per request.
 * scripts/add-user.mjs must use the same recipe.
 */
export async function passwordKey(email: string, password: string): Promise<string> {
  const text = new TextEncoder();
  const material = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: text.encode(`lom:${email.trim().toLowerCase()}`), iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    256,
  );
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}
