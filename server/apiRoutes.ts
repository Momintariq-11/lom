import { clearLoginTries, countLoginTry, isFromOurApp, loginTry, passedTurnstile } from './loginProtection';
import { hashPasswordKey, hashToken, isPasswordKey, newSessionToken, verifyPasswordKey } from './passwords';
import { isValidRecord, readState, staffMayWrite, writeState } from './sharedRecords';

interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
  batch(stmts: D1StatementLike[]): Promise<Array<{ results: Array<Record<string, unknown>> }>>;
}

export interface Env {
  DB: D1DatabaseLike;
  /** Both come from Cloudflare settings, never from the code */
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET?: string;
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'employee';
  password_hash: string;
  preferred_language: 'en' | 'ur';
  is_active: number;
  must_change_password: number;
  can_see_cost_profit: number;
  can_give_discounts: number;
  can_see_ledgers: number;
  can_give_wholesale: number;
}

interface PagePermRow {
  page_key: string;
  can_view: number;
  can_add: number;
  can_edit: number;
  can_cancel: number;
}

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

/** The sign-in cookie: page scripts cannot read it, and it only travels over https to this address. */
const sessionCookie = (token: string, maxAge: number) =>
  `lom_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

const sessionToken = (req: Request) => req.headers.get('Cookie')?.match(/(?:^|;\s*)lom_session=([a-f0-9]+)/)?.[1];

function sanitizeUser(u: UserRow, perms: PagePermRow[]) {
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    preferred_language: u.preferred_language,
    is_active: Boolean(u.is_active),
    must_change_password: Boolean(u.must_change_password),
    can_see_cost_profit: u.role === 'admin' || Boolean(u.can_see_cost_profit),
    can_give_discounts: u.role === 'admin' || Boolean(u.can_give_discounts),
    can_see_ledgers: u.role === 'admin' || Boolean(u.can_see_ledgers),
    can_give_wholesale: u.role === 'admin' || Boolean(u.can_give_wholesale),
    permissions: perms.map((p) => ({
      page_key: p.page_key,
      can_view: Boolean(p.can_view),
      can_add: Boolean(p.can_add),
      can_edit: Boolean(p.can_edit),
      can_cancel: Boolean(p.can_cancel),
    })),
  };
}

async function getAuthenticatedUser(req: Request, env: Env): Promise<UserRow | null> {
  const token = sessionToken(req);
  if (!token) return null;

  const tokenHash = await hashToken(token);
  const row = await env.DB.prepare(
    `select u.* from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = ? and s.expires_at > datetime('now') and u.is_active = 1`,
  )
    .bind(tokenHash)
    .first<UserRow>();

  return row ?? null;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;

    try {
      if (!isFromOurApp(req)) {
        return json({ error: 'This request did not come from the app' }, 403);
      }

      // GET /api/auth/login-setup (the public half of the Turnstile key, for the login page)
      if (path === '/api/auth/login-setup' && req.method === 'GET') {
        return env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET
          ? json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY })
          : json({ error: 'Sign-in is not set up yet' }, 503);
      }

      // POST /api/auth/login
      if (path === '/api/auth/login' && req.method === 'POST') {
        const body = (await req.json()) as { email?: unknown; key?: unknown; turnstileToken?: unknown };
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (!email || !isPasswordKey(body.key)) {
          return json({ error: 'Email and password are required' }, 400);
        }
        // Without its secret the check cannot run, so nobody gets in
        if (!env.TURNSTILE_SECRET) {
          return json({ error: 'Sign-in is not set up yet' }, 503);
        }
        const thisTry = await loginTry(req, email);
        if (!(await countLoginTry(env.DB, thisTry))) {
          return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
        }
        if (!(await passedTurnstile(env.TURNSTILE_SECRET, body.turnstileToken, req))) {
          return json({ error: 'The security check did not pass. Please try again.' }, 403);
        }

        const user = await env.DB.prepare('select * from users where lower(email) = ?')
          .bind(email)
          .first<UserRow>();
        if (!user || !user.is_active) {
          return json({ error: 'Invalid email or password' }, 401);
        }

        const recent = await env.DB.prepare(
          `select count(*) as n from login_failures where user_id = ? and failed_at > datetime('now', '-15 minutes')`,
        )
          .bind(user.id)
          .first<{ n: number }>();
        if (recent && recent.n >= 10) {
          return json({ error: 'Too many wrong passwords. Try again in 15 minutes.' }, 429);
        }
        if (!(await verifyPasswordKey(body.key, user.password_hash))) {
          await env.DB.prepare('insert into login_failures (user_id) values (?)').bind(user.id).run();
          return json({ error: 'Invalid email or password' }, 401);
        }
        await env.DB.prepare('delete from login_failures where user_id = ?').bind(user.id).run();
        await clearLoginTries(env.DB, thisTry);

        const token = newSessionToken();
        const tokenHash = await hashToken(token);
        await env.DB.prepare(
          `insert into sessions (token_hash, user_id, expires_at)
           values (?, ?, datetime('now', '+7 days'))`,
        )
          .bind(tokenHash, user.id)
          .run();

        await env.DB.prepare(
          `insert into audit_logs (actor_id, actor_name, action, table_name, record_id, reason)
           values (?, ?, 'login', 'users', ?, 'Signed in')`,
        )
          .bind(user.id, user.full_name, user.email)
          .run();

        const permsRes = await env.DB.prepare('select * from user_page_permissions where user_id = ?')
          .bind(user.id)
          .all<PagePermRow>();

        return json({ user: sanitizeUser(user, permsRes.results) }, 200, {
          'Set-Cookie': sessionCookie(token, 604800),
        });
      }

      // POST /api/auth/logout
      if (path === '/api/auth/logout' && req.method === 'POST') {
        const token = sessionToken(req);
        if (token) {
          await env.DB.prepare('delete from sessions where token_hash = ?').bind(await hashToken(token)).run();
        }
        return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
      }

      // All endpoints below require authentication
      const currentUser = await getAuthenticatedUser(req, env);
      if (!currentUser) {
        return json({ error: 'Unauthorized' }, 401);
      }

      // GET /api/auth/me
      if (path === '/api/auth/me' && req.method === 'GET') {
        const permsRes = await env.DB.prepare('select * from user_page_permissions where user_id = ?')
          .bind(currentUser.id)
          .all<PagePermRow>();
        return json({ user: sanitizeUser(currentUser, permsRes.results) });
      }

      // Everything else stays closed until the temporary password has been replaced
      if (currentUser.must_change_password && !path.startsWith('/api/auth/')) {
        return json({ error: 'Choose your own password first' }, 403);
      }

      // GET /api/state?since=N&after=S (one page of factory records changed after version N)
      if (path === '/api/state' && req.method === 'GET') {
        const since = Number(url.searchParams.get('since') ?? 0);
        const after = Number(url.searchParams.get('after') ?? Number.MAX_SAFE_INTEGER);
        if (!Number.isSafeInteger(since) || !Number.isSafeInteger(after)) return json({ error: 'Invalid data' }, 400);
        return json(await readState(env.DB, since, after));
      }

      // POST /api/state (save changed factory records; 409 if another device saved first)
      if (path === '/api/state' && req.method === 'POST') {
        const body = (await req.json()) as { base?: unknown; writeId?: unknown; records?: unknown };
        const { base, writeId, records } = body;
        if (
          typeof base !== 'number' ||
          !Number.isInteger(base) ||
          typeof writeId !== 'string' ||
          writeId.length < 16 ||
          !Array.isArray(records) ||
          records.length === 0 ||
          !records.every(isValidRecord)
        ) {
          return json({ error: 'Invalid data' }, 400);
        }
        if (currentUser.role !== 'admin') {
          const rights = await env.DB.prepare('select * from user_page_permissions where user_id = ?')
            .bind(currentUser.id)
            .all<PagePermRow>();
          if (!staffMayWrite(records, rights.results)) {
            return json({ error: 'You do not have permission to do this. Ask the Admin.' }, 403);
          }
        }
        const version = await writeState(env.DB, currentUser.id, base, writeId, records);
        return version === null ? json({ error: 'Out of date' }, 409) : json({ version });
      }

      // POST /api/auth/language
      if (path === '/api/auth/language' && req.method === 'POST') {
        const body = (await req.json()) as { lang?: string };
        const lang = body.lang === 'ur' ? 'ur' : 'en';
        await env.DB.prepare(`update users set preferred_language = ?, updated_at = datetime('now') where id = ?`)
          .bind(lang, currentUser.id)
          .run();
        return json({ ok: true, preferred_language: lang });
      }

      // POST /api/auth/change-password
      if (path === '/api/auth/change-password' && req.method === 'POST') {
        const body = (await req.json()) as { key?: unknown };
        if (!isPasswordKey(body.key)) {
          return json({ error: 'Invalid data' }, 400);
        }
        const nextHash = await hashPasswordKey(body.key);
        await env.DB.prepare(
          `update users set password_hash = ?, must_change_password = 0, updated_at = datetime('now') where id = ?`,
        )
          .bind(nextHash, currentUser.id)
          .run();

        await env.DB.prepare(
          `insert into audit_logs (actor_id, actor_name, action, table_name, record_id, reason)
           values (?, ?, 'edited', 'users', ?, 'Updated account password')`,
        )
          .bind(currentUser.id, currentUser.full_name, currentUser.email)
          .run();

        return json({ ok: true });
      }

      // GET /api/users (Admin only — view existing users; new ones are added with POST below)
      if (path === '/api/users' && req.method === 'GET') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403);
        }
        const usersRes = await env.DB.prepare('select * from users order by created_at asc').all<UserRow>();
        const permsRes = await env.DB.prepare('select * from user_page_permissions').all<
          PagePermRow & { user_id: string }
        >();

        const users = usersRes.results.map((u) =>
          sanitizeUser(
            u,
            permsRes.results.filter((p) => p.user_id === u.id),
          ),
        );
        return json({ users });
      }

      // POST /api/users (Admin only: add a cashier, who may sell until the Admin ticks more)
      if (path === '/api/users' && req.method === 'POST') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403);
        }
        const body = (await req.json()) as { email?: unknown; full_name?: unknown; key?: unknown };
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const name = typeof body.full_name === 'string' ? body.full_name.trim() : '';
        if (!/^[^\s@]+@[^\s@]+$/.test(email) || !name || !isPasswordKey(body.key)) {
          return json({ error: 'Name, email and password are required' }, 400);
        }
        if (await env.DB.prepare('select id from users where lower(email) = ?').bind(email).first()) {
          return json({ error: 'This email already has an account' }, 409);
        }

        const id = `usr-${crypto.randomUUID()}`;
        const passwordHash = await hashPasswordKey(body.key);
        await env.DB.batch([
          env.DB.prepare(
            `insert into users (id, email, full_name, role, password_hash) values (?, ?, ?, 'employee', ?)`,
          ).bind(id, email, name, passwordHash),
          ...['dashboard', 'production_board', 'stock', 'sales', 'parties'].map((page) =>
            env.DB.prepare(
              'insert into user_page_permissions (user_id, page_key, can_view, can_add) values (?, ?, 1, ?)',
            ).bind(id, page, page === 'sales' ? 1 : 0),
          ),
          env.DB.prepare(
            `insert into audit_logs (actor_id, actor_name, action, table_name, record_id, reason)
             values (?, ?, 'added', 'users', ?, 'Added staff account')`,
          ).bind(currentUser.id, currentUser.full_name, email),
        ]);
        return json({ ok: true });
      }

      // PUT /api/users/:id/permissions (Admin only)
      const permMatch = path.match(/^\/api\/users\/([^/]+)\/permissions$/);
      if (permMatch && req.method === 'PUT') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403);
        }
        const targetId = permMatch[1];
        const target = await env.DB.prepare('select * from users where id = ?').bind(targetId).first<UserRow>();
        if (!target) {
          return json({ error: 'User not found' }, 404);
        }

        const body = (await req.json()) as {
          is_active: boolean;
          can_see_cost_profit: boolean;
          can_give_discounts: boolean;
          can_see_ledgers: boolean;
          can_give_wholesale: boolean;
          permissions: Array<{
            page_key: string;
            can_view: boolean;
            can_add: boolean;
            can_edit: boolean;
            can_cancel: boolean;
          }>;
        };

        const stmts = [
          env.DB.prepare(
            `update users set is_active = ?, can_see_cost_profit = ?, can_give_discounts = ?, can_see_ledgers = ?, can_give_wholesale = ?, updated_at = datetime('now') where id = ?`,
          ).bind(
            body.is_active ? 1 : 0,
            body.can_see_cost_profit ? 1 : 0,
            body.can_give_discounts ? 1 : 0,
            body.can_see_ledgers ? 1 : 0,
            body.can_give_wholesale ? 1 : 0,
            targetId,
          ),
          env.DB.prepare('delete from user_page_permissions where user_id = ?').bind(targetId),
          ...(body.permissions ?? []).map((p) =>
            env.DB.prepare(
              `insert into user_page_permissions (user_id, page_key, can_view, can_add, can_edit, can_cancel)
               values (?, ?, ?, ?, ?, ?)`,
            ).bind(
              targetId,
              p.page_key,
              p.can_view ? 1 : 0,
              p.can_add ? 1 : 0,
              p.can_edit ? 1 : 0,
              p.can_cancel ? 1 : 0,
            ),
          ),
          env.DB.prepare(
            `insert into audit_logs (actor_id, actor_name, action, table_name, record_id, reason, before_data, after_data)
             values (?, ?, 'edited', 'users', ?, 'Updated staff permissions', ?, ?)`,
          ).bind(
            currentUser.id,
            currentUser.full_name,
            target.email,
            JSON.stringify({
              active: Boolean(target.is_active),
              cost: Boolean(target.can_see_cost_profit),
              discounts: Boolean(target.can_give_discounts),
              ledgers: Boolean(target.can_see_ledgers),
              wholesale: Boolean(target.can_give_wholesale),
            }),
            JSON.stringify({
              active: body.is_active,
              cost: body.can_see_cost_profit,
              discounts: body.can_give_discounts,
              ledgers: body.can_see_ledgers,
              wholesale: body.can_give_wholesale,
            }),
          ),
        ];

        await env.DB.batch(stmts);
        return json({ ok: true });
      }

      // GET /api/audit-logs (Admin only)
      if (path === '/api/audit-logs' && req.method === 'GET') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403);
        }
        const logs = await env.DB.prepare(
          `select * from audit_logs where table_name <> 'login_attempts' order by id desc limit 100`,
        ).all();
        return json({ logs: logs.results });
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Internal server error' }, 500);
    }
  },
};
