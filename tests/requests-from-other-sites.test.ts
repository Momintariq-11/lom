import { describe, expect, it } from 'vitest';
import { APP, startTestServer } from './testServer';

const REFUSED = 'This request did not come from the app';

async function answer(method: string, path: string, origin: string | null) {
  const server = await startTestServer();
  const res = await server.call(path, { method, headers: origin === null ? {} : { Origin: origin }, body: method === 'GET' ? undefined : {} });
  return { status: res.status, error: ((await res.json()) as { error?: string }).error };
}

describe('requests that change something', () => {
  const routes = [
    ['POST', '/api/auth/login'],
    ['POST', '/api/auth/logout'],
    ['POST', '/api/auth/change-password'],
    ['POST', '/api/state'],
    ['POST', '/api/users'],
    ['PUT', '/api/users/u1/permissions'],
    ['DELETE', '/api/anything'],
  ];

  it.each(routes)('%s %s is refused from anywhere but the app', async (method, path) => {
    const others = ['', 'null', 'https://evil.example', 'http://lom.example', `${APP}.evil.example`, 'https://x.lom.example', `${APP}:8443`];
    for (const origin of others) expect(await answer(method, path, origin)).toEqual({ status: 403, error: REFUSED });
    expect((await answer(method, path, APP)).error).not.toBe(REFUSED);
  });

  it('refuses a missing Origin header', async () => {
    const { default: api } = await import('../server/apiRoutes');
    const res = await api.fetch(new Request(`${APP}/api/auth/logout`, { method: 'POST' }), { DB: {} as never });
    expect(res.status).toBe(403);
  });

  it('still allows plain reading, where browsers send no Origin', async () => {
    const { default: api } = await import('../server/apiRoutes');
    const env = { DB: {} as never, TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET: 'secret' };
    expect((await api.fetch(new Request(`${APP}/api/auth/login-setup`), env)).status).toBe(200);
  });
});
