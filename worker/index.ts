import { generateSessionToken, hashPassword, hashToken, verifyPassword } from './crypto';

export interface D1DatabaseLike {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<{ success: boolean }>;
    };
  };
  batch(stmts: unknown[]): Promise<unknown[]>;
}

export interface Env {
  DB: D1DatabaseLike;
  ASSETS?: { fetch(req: Request): Promise<Response> };
  ALLOWED_ORIGIN?: string;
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

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*';
  const allowed = env.ALLOWED_ORIGIN || origin;
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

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
  const auth = req.headers.get('Authorization');
  let token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : '';

  if (!token) {
    const cookie = req.headers.get('Cookie') ?? '';
    const match = cookie.match(/(?:^|;\s*)lom_session=([a-f0-9]+)/i);
    if (match) token = match[1];
  }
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

export async function nextSerial(
  db: D1DatabaseLike,
  docType: 'PUR' | 'ISS' | 'RCV' | 'JOB' | 'SAL' | 'PAY' | 'EXP' | 'ROL',
): Promise<string> {
  const row = await db
    .prepare(
      `update serial_sequences
       set last_number = last_number + 1
       where doc_type = ?
       returning prefix, last_number`,
    )
    .bind(docType)
    .first<{ prefix: string; last_number: number }>();

  if (!row) throw new Error(`Unknown serial doc_type: ${docType}`);
  return `${row.prefix}-${String(row.last_number).padStart(4, '0')}`;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = corsHeaders(req, env);
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(req.url);
    const path = url.pathname;

    if (!path.startsWith('/api/')) {
      if (env.ASSETS) {
        return env.ASSETS.fetch(req);
      }
      return new Response('Not found', { status: 404 });
    }

    try {
      // POST /api/auth/login
      if (path === '/api/auth/login' && req.method === 'POST') {
        const body = (await req.json()) as { email?: string; password?: string };
        const email = body.email?.trim().toLowerCase() ?? '';
        const password = body.password ?? '';
        if (!email || !password) {
          return json({ error: 'Email and password are required' }, 400, headers);
        }

        const user = await env.DB.prepare('select * from users where lower(email) = ?')
          .bind(email)
          .first<UserRow>();

        if (!user || !user.is_active || !(await verifyPassword(password, user.password_hash))) {
          return json({ error: 'Invalid email or password' }, 401, headers);
        }

        const token = generateSessionToken();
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

        return json(
          { token, user: sanitizeUser(user, permsRes.results) },
          200,
          {
            ...headers,
            'Set-Cookie': `lom_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
          },
        );
      }

      // POST /api/auth/logout
      if (path === '/api/auth/logout' && req.method === 'POST') {
        const auth = req.headers.get('Authorization');
        const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : '';
        if (bearer) {
          await env.DB.prepare('delete from sessions where token_hash = ?')
            .bind(await hashToken(bearer))
            .run();
        }
        return json({ ok: true }, 200, {
          ...headers,
          'Set-Cookie': 'lom_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
        });
      }

      // All endpoints below require authentication
      const currentUser = await getAuthenticatedUser(req, env);
      if (!currentUser) {
        return json({ error: 'Unauthorized' }, 401, headers);
      }

      // GET /api/auth/me
      if (path === '/api/auth/me' && req.method === 'GET') {
        const permsRes = await env.DB.prepare('select * from user_page_permissions where user_id = ?')
          .bind(currentUser.id)
          .all<PagePermRow>();
        return json({ user: sanitizeUser(currentUser, permsRes.results) }, 200, headers);
      }

      // POST /api/auth/language
      if (path === '/api/auth/language' && req.method === 'POST') {
        const body = (await req.json()) as { lang?: string };
        const lang = body.lang === 'ur' ? 'ur' : 'en';
        await env.DB.prepare(`update users set preferred_language = ?, updated_at = datetime('now') where id = ?`)
          .bind(lang, currentUser.id)
          .run();
        return json({ ok: true, preferred_language: lang }, 200, headers);
      }

      // POST /api/auth/change-password
      if (path === '/api/auth/change-password' && req.method === 'POST') {
        const body = (await req.json()) as { password?: string };
        if (!body.password || body.password.length < 8) {
          return json({ error: 'Password must be at least 8 characters' }, 400, headers);
        }
        const nextHash = await hashPassword(body.password);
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

        return json({ ok: true }, 200, headers);
      }

      // GET /api/users (Admin only — view existing users; developer provisions users in D1)
      if (path === '/api/users' && req.method === 'GET') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403, headers);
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
        return json({ users }, 200, headers);
      }

      // PUT /api/users/:id/permissions (Admin only)
      const permMatch = path.match(/^\/api\/users\/([^/]+)\/permissions$/);
      if (permMatch && req.method === 'PUT') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403, headers);
        }
        const targetId = permMatch[1];
        const target = await env.DB.prepare('select * from users where id = ?').bind(targetId).first<UserRow>();
        if (!target) {
          return json({ error: 'User not found' }, 404, headers);
        }

        const body = (await req.json()) as {
          is_active: boolean;
          can_see_cost_profit: boolean;
          can_give_discounts: boolean;
          can_see_ledgers: boolean;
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
            `update users set is_active = ?, can_see_cost_profit = ?, can_give_discounts = ?, can_see_ledgers = ?, updated_at = datetime('now') where id = ?`,
          ).bind(
            body.is_active ? 1 : 0,
            body.can_see_cost_profit ? 1 : 0,
            body.can_give_discounts ? 1 : 0,
            body.can_see_ledgers ? 1 : 0,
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
            }),
            JSON.stringify({
              active: body.is_active,
              cost: body.can_see_cost_profit,
              discounts: body.can_give_discounts,
              ledgers: body.can_see_ledgers,
            }),
          ),
        ];

        await env.DB.batch(stmts);
        return json({ ok: true }, 200, headers);
      }

      // GET /api/audit-logs (Admin only)
      if (path === '/api/audit-logs' && req.method === 'GET') {
        if (currentUser.role !== 'admin') {
          return json({ error: 'Forbidden: Admin access required' }, 403, headers);
        }
        const logs = await env.DB.prepare('select * from audit_logs order by id desc limit 100').all();
        return json({ logs: logs.results }, 200, headers);
      }

      return json({ error: 'Not found' }, 404, headers);
    } catch (err) {
      return json({ error: err instanceof Error ? err.message : 'Internal server error' }, 500, headers);
    }
  },
};
