import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { networkAddress } from '../server/loginProtection';
import { hashPasswordKey } from '../server/passwords';
import { startTestServer } from './testServer';

const RIGHT = 'a'.repeat(64);
const WRONG = 'b'.repeat(64);
type Server = Awaited<ReturnType<typeof startTestServer>>;

const addPerson = async (server: Server, email: string) =>
  server.query("insert into users (id, email, full_name, role, password_hash) values (?, ?, 'Test', 'admin', ?)", [
    email,
    email,
    await hashPasswordKey(RIGHT),
  ]);

const signIn = (server: Server, email: string, key: string, ip?: string, turnstileToken: unknown = 'good') =>
  server.call('/api/auth/login', { method: 'POST', body: { email, key, turnstileToken }, ip });

const turnstile = vi.fn<typeof fetch>();

beforeEach(() => {
  // Stands in for Cloudflare: only the token "good" passes
  turnstile.mockReset().mockImplementation(async (_url, init) =>
    Response.json({ success: (init?.body as FormData).get('response') === 'good' }),
  );
  vi.stubGlobal('fetch', turnstile);
});
afterEach(() => vi.unstubAllGlobals());

describe('Turnstile on sign-in', () => {
  it('lets the right password in after the check, using the secret from the settings', async () => {
    const server = await startTestServer();
    await addPerson(server, 'a@x.pk');
    const res = await signIn(server, 'a@x.pk', RIGHT);
    expect(res.status).toBe(200);
    expect(res.headers.get('Set-Cookie')).toContain('lom_session=');
    const [url, init] = turnstile.mock.calls[0];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect((init?.body as FormData).get('secret')).toBe('secret');
  });

  it('refuses a missing or fake token before looking at the password', async () => {
    const server = await startTestServer();
    await addPerson(server, 'a@x.pk');
    for (const token of [undefined, '', 'fake', 5]) {
      expect((await server.call('/api/auth/login', { method: 'POST', body: { email: 'a@x.pk', key: WRONG, turnstileToken: token } })).status).toBe(403);
    }
    expect(server.query('select * from login_failures')).toHaveLength(0);
    expect((await signIn(server, 'a@x.pk', RIGHT, '203.0.113.2', 'fake')).status).toBe(403);
  });

  it('refuses when Cloudflare cannot be reached', async () => {
    const server = await startTestServer();
    await addPerson(server, 'a@x.pk');
    turnstile.mockRejectedValue(new Error('down'));
    expect((await signIn(server, 'a@x.pk', RIGHT)).status).toBe(403);
  });

  it('lets nobody in until the secret is set', async () => {
    const server = await startTestServer({});
    await addPerson(server, 'a@x.pk');
    expect((await signIn(server, 'a@x.pk', RIGHT)).status).toBe(503);
    expect((await server.call('/api/auth/login-setup')).status).toBe(503);
  });

  it('gives the page the site key only, never the secret', async () => {
    const server = await startTestServer();
    expect(await (await server.call('/api/auth/login-setup')).json()).toEqual({ turnstileSiteKey: 'site' });
  });
});

describe('limit per network address', () => {
  it('stops one address after 20 tries across many accounts, even all at once', async () => {
    const server = await startTestServer();
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => signIn(server, `p${i}@x.pk`, WRONG)));
    expect(results.filter((r) => r.status === 401)).toHaveLength(20);
    expect(results.filter((r) => r.status === 429)).toHaveLength(10);
    expect((await signIn(server, 'p99@x.pk', WRONG, '203.0.113.2')).status).toBe(401);
  });

  it('cannot be used by one address to lock a real person out', async () => {
    const server = await startTestServer();
    await addPerson(server, 'owner@x.pk');
    const attack = await Promise.all(Array.from({ length: 20 }, () => signIn(server, 'owner@x.pk', WRONG, '198.51.100.9')));
    expect(attack.filter((r) => r.status === 401)).toHaveLength(5);
    expect((await signIn(server, 'owner@x.pk', RIGHT, '203.0.113.1')).status).toBe(200);
  });

  it('keeps the account lock for an attack from several addresses', async () => {
    const server = await startTestServer();
    await addPerson(server, 'owner@x.pk');
    for (let i = 0; i < 10; i += 1) await signIn(server, 'owner@x.pk', WRONG, `198.51.100.${i % 2}`);
    expect((await signIn(server, 'owner@x.pk', RIGHT, '203.0.113.1')).status).toBe(429);
  });

  it('opens again after 15 minutes', async () => {
    const server = await startTestServer();
    await addPerson(server, 'a@x.pk');
    for (let i = 0; i < 6; i += 1) await signIn(server, 'a@x.pk', WRONG);
    expect((await signIn(server, 'a@x.pk', RIGHT)).status).toBe(429);
    server.query("update audit_logs set created_at = datetime('now', '-16 minutes')");
    expect((await signIn(server, 'a@x.pk', RIGHT)).status).toBe(200);
  });

  it('starts fresh after a correct password, and stays out of the history screen', async () => {
    const server = await startTestServer();
    await addPerson(server, 'a@x.pk');
    server.query('update users set must_change_password = 0');
    for (let round = 0; round < 3; round += 1) {
      for (let i = 0; i < 3; i += 1) expect((await signIn(server, 'a@x.pk', WRONG)).status).toBe(401);
      expect((await signIn(server, 'a@x.pk', RIGHT)).status).toBe(200);
    }
    const signedIn = await signIn(server, 'a@x.pk', RIGHT);
    await signIn(server, 'a@x.pk', WRONG);
    const cookie = signedIn.headers.get('Set-Cookie')!.split(';')[0];
    const { logs } = (await (await server.call('/api/audit-logs', { headers: { Cookie: cookie } })).json()) as { logs: Array<{ table_name: string }> };
    expect(logs.length).toBe(4);
    expect(logs.every((l) => l.table_name === 'users')).toBe(true);
    const kept = JSON.stringify(server.query("select * from audit_logs where table_name = 'login_attempts'"));
    expect(kept).not.toContain('203.0.113.1');
    expect(kept).not.toContain('a@x.pk');
  });

  it('counts a whole IPv6 connection as one address', () => {
    expect(networkAddress('2001:db8:1:2:aaaa::1')).toBe(networkAddress('2001:0db8:1:2:bbbb:1:2:3'));
    expect(networkAddress('2001:db8:1:2::1')).not.toBe(networkAddress('2001:db8:1:3::1'));
    expect(networkAddress('2001:db8::1')).toBe('2001:db8:0:0');
    expect(networkAddress('203.0.113.1')).toBe('203.0.113.1');
  });
});
