-- People who can sign in, what each may do, and who did what.
-- password_hash is a one-way scramble (server/passwords.ts); the real password is never stored.

create table if not exists users (
  id text primary key,
  email text unique not null,
  full_name text not null,
  role text not null default 'employee' check (role in ('admin', 'employee')),
  password_hash text not null,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ur')),
  is_active integer not null default 1 check (is_active in (0, 1)),
  must_change_password integer not null default 1 check (must_change_password in (0, 1)),
  can_see_cost_profit integer not null default 0 check (can_see_cost_profit in (0, 1)),
  can_give_discounts integer not null default 0 check (can_give_discounts in (0, 1)),
  can_see_ledgers integer not null default 0 check (can_see_ledgers in (0, 1)),
  can_give_wholesale integer not null default 0 check (can_give_wholesale in (0, 1)),
  created_at text not null default (datetime('now')),
  updated_at text not null default (datetime('now'))
);

create table if not exists user_page_permissions (
  user_id text not null references users(id) on delete cascade,
  page_key text not null,
  can_view integer not null default 0 check (can_view in (0, 1)),
  can_add integer not null default 0 check (can_add in (0, 1)),
  can_edit integer not null default 0 check (can_edit in (0, 1)),
  can_cancel integer not null default 0 check (can_cancel in (0, 1)),
  primary key (user_id, page_key)
);

create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at text not null,
  created_at text not null default (datetime('now'))
);

create index if not exists idx_sessions_user on sessions(user_id);

-- Wrong passwords; 10 within 15 minutes pauses sign-in for that person
create table if not exists login_failures (
  user_id text not null references users(id) on delete cascade,
  failed_at text not null default (datetime('now'))
);

create index if not exists idx_login_failures_user on login_failures(user_id, failed_at);

create table if not exists audit_logs (
  id integer primary key autoincrement,
  actor_id text references users(id),
  actor_name text not null,
  action text not null check (action in ('added', 'edited', 'cancelled', 'login')),
  table_name text not null,
  record_id text not null default '',
  serial_no text not null default '',
  reason text not null default '',
  before_data text,
  after_data text,
  created_at text not null default (datetime('now'))
);

create index if not exists idx_audit_logs_created on audit_logs(created_at desc);
