import type { D1DatabaseLike } from './apiRoutes';
import { hashToken } from './passwords';

// Per network address, in any 15 minutes
const MAX_TRIES = 20;
// Below the 10 wrong passwords that lock an account, so one address alone can never lock someone out
const MAX_TRIES_PER_ACCOUNT = 5;

const CHANGING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/** False when a request that changes something did not come from the app's own pages. */
export function isFromOurApp(req: Request): boolean {
  return !CHANGING_METHODS.includes(req.method) || req.headers.get('Origin') === new URL(req.url).origin;
}

/** One home or shop gets a whole /64 of IPv6 addresses, so those count as one. */
export function networkAddress(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [start, end] = ip.toLowerCase().split('::');
  const left = start ? start.split(':') : [];
  const right = end ? end.split(':') : [];
  const groups = end === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

export interface LoginTry {
  address: string;
  account: string;
}

export async function loginTry(req: Request, email: string): Promise<LoginTry> {
  // Cloudflare sets this header itself; a visitor cannot fake it
  const ip = networkAddress(req.headers.get('CF-Connecting-IP') ?? 'unknown');
  return { address: await hashToken(`login-address:${ip}`), account: await hashToken(`login-account:${email}`) };
}

/**
 * Counts this try, or returns false if the address has used up its tries. Counting and checking are one
 * statement, so many requests at the same moment cannot slip past the limit.
 * Tries are kept in audit_logs under 'login_attempts', scrambled, and hidden from the history screen.
 */
export async function countLoginTry(db: D1DatabaseLike, { address, account }: LoginTry): Promise<boolean> {
  const counted = await db
    .prepare(
      `insert into audit_logs (actor_name, action, table_name, record_id, serial_no)
       select 'Sign-in check', 'login', 'login_attempts', ?1, ?2
       where (select count(*) from audit_logs where created_at > datetime('now', '-15 minutes')
                and table_name = 'login_attempts' and record_id = ?1) < ?3
         and (select count(*) from audit_logs where created_at > datetime('now', '-15 minutes')
                and table_name = 'login_attempts' and record_id = ?1 and serial_no = ?2) < ?4
       returning id`,
    )
    .bind(address, account, MAX_TRIES, MAX_TRIES_PER_ACCOUNT)
    .first();
  return counted !== null;
}

/** After a correct password: forget this person's tries, and everyone's expired ones. */
export async function clearLoginTries(db: D1DatabaseLike, { address, account }: LoginTry): Promise<void> {
  await db
    .prepare(
      `delete from audit_logs where created_at > datetime('now', '-7 days') and table_name = 'login_attempts'
         and (created_at <= datetime('now', '-15 minutes') or (record_id = ? and serial_no = ?))`,
    )
    .bind(address, account)
    .run();
}

/** Asks Cloudflare whether a Turnstile token is real. Any doubt, including Cloudflare not answering, is a no. */
export async function passedTurnstile(secret: string, token: unknown, req: Request): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  const form = new FormData();
  form.set('secret', secret);
  form.set('response', token);
  const ip = req.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    return ((await res.json()) as { success?: unknown }).success === true;
  } catch {
    return false;
  }
}
