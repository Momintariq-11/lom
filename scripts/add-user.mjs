// Creates a LOM login, or resets the password if the email already exists.
//   npm run user:add -- "Full Name" name@example.com admin|employee [--local]
import { execFileSync } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2).filter((a) => a !== '--local');
const [name, rawEmail, role] = args;
if (!name || !rawEmail?.includes('@') || !['admin', 'employee'].includes(role)) {
  console.error('Usage: npm run user:add -- "Full Name" name@example.com admin|employee [--local]');
  process.exit(1);
}

const q = (s) => `'${s.replaceAll("'", "''")}'`;
const plainEmail = rawEmail.trim().toLowerCase();
const email = q(plainEmail);
const password = randomBytes(9).toString('base64url');
// Same recipe as src/lib/passwordKey.ts, then server/passwords.ts
const key = pbkdf2Sync(password, `lom:${plainEmail}`, 600_000, 32, 'sha256').toString('hex');
const salt = randomBytes(16).toString('hex');
const hash = `sha256$${salt}$${createHash('sha256').update(salt + key).digest('hex')}`;

const staffPages = ['dashboard', 'production_board', 'stock', 'sales', 'parties'];
const sql = `
insert into users (id, email, full_name, role, password_hash) values (${q(`usr-${randomUUID()}`)}, ${email}, ${q(name)}, ${q(role)}, ${q(hash)})
  on conflict (email) do update set full_name = excluded.full_name, role = excluded.role, password_hash = excluded.password_hash, must_change_password = 1, is_active = 1;
delete from login_failures where user_id = (select id from users where email = ${email});
delete from sessions where user_id = (select id from users where email = ${email});
${role === 'employee' ? staffPages.map((p) => `insert or ignore into user_page_permissions (user_id, page_key, can_view, can_add) select id, ${q(p)}, 1, ${p === 'sales' ? 1 : 0} from users where email = ${email};`).join('\n') : ''}
`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lom-user-'));
const file = path.join(dir, 'user.sql');
try {
  fs.writeFileSync(file, sql, { mode: 0o600 });
  const where = process.argv.includes('--local') ? '--local' : '--remote';
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'lom-textile-db', where, '--yes', '--file', file], { stdio: ['ignore', 'ignore', 'inherit'] });
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(`\nLogin ready\n  Email:    ${plainEmail}\n  Password: ${password}\nThey will be asked to choose their own password the first time they sign in.`);
