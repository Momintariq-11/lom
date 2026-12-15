import fs from 'node:fs';
import initSqlJs, { type SqlValue } from 'sql.js';
import api, { type D1DatabaseLike, type Env } from '../server/apiRoutes';

export const APP = 'https://lom.example';

/** The real server code on a throwaway in-memory database, built from the real migration files. */
export async function startTestServer(settings: Partial<Env> = { TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET: 'secret' }) {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  sqlite.run('pragma foreign_keys = on');
  for (const file of fs.readdirSync('d1/migrations').sort()) sqlite.run(fs.readFileSync(`d1/migrations/${file}`, 'utf8'));

  const query = (sql: string, values: unknown[] = []) => {
    const stmt = sqlite.prepare(sql, values as SqlValue[]);
    const rows: Array<Record<string, unknown>> = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  };
  type Statement = ReturnType<D1DatabaseLike['prepare']>;
  const prepare = (sql: string, values: unknown[] = []): Statement => ({
    bind: (...next) => prepare(sql, next),
    first: async <T>() => (query(sql, values)[0] as T | undefined) ?? null,
    all: async <T>() => ({ results: query(sql, values) as T[] }),
    run: async () => ({ success: query(sql, values).length >= 0 }),
  });
  const DB: D1DatabaseLike = {
    prepare: (sql) => prepare(sql),
    batch: async (stmts) => Promise.all(stmts.map((s) => s.all())),
  };

  const call = (path: string, { method = 'GET', body, ip = '203.0.113.1', headers = {} }: {
    method?: string;
    body?: unknown;
    ip?: string;
    headers?: Record<string, string>;
  } = {}) =>
    api.fetch(
      new Request(`${APP}${path}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { Origin: APP, 'CF-Connecting-IP': ip, ...headers },
      }),
      { DB, ...settings },
    );

  return { query, call };
}
