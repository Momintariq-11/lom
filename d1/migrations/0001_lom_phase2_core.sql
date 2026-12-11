-- LOM Textile Factory Management System
-- Phase 2: Cloudflare D1 Schema (Users, Permissions, Sessions, Serial Sequences, Closed Days, Audit Logs)
-- All monetary amounts are integer paisa; all lengths are integer centimetres.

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

create table if not exists company_settings (
  id integer primary key check (id = 1),
  company_name text not null default 'LOM',
  tagline text not null default 'Textile Factory Management',
  phone text not null default '',
  address text not null default '',
  default_wholesale_margin_pct integer not null default 15,
  default_shop_margin_pct integer not null default 30,
  day_status text not null default 'open' check (day_status in ('open', 'closed')),
  open_date text not null default (date('now')),
  updated_by text references users(id),
  updated_at text not null default (datetime('now'))
);

insert or ignore into company_settings (id, company_name, tagline)
values (1, 'LOM', 'Textile Factory Management');

create table if not exists serial_sequences (
  doc_type text primary key check (doc_type in ('PUR', 'ISS', 'RCV', 'JOB', 'SAL', 'PAY', 'EXP', 'ROL')),
  prefix text not null,
  last_number integer not null default 0
);

insert or ignore into serial_sequences (doc_type, prefix, last_number) values
  ('PUR', 'PUR', 0),
  ('ISS', 'ISS', 0),
  ('RCV', 'RCV', 0),
  ('JOB', 'JOB', 0),
  ('SAL', 'SAL', 0),
  ('PAY', 'PAY', 0),
  ('EXP', 'EXP', 0),
  ('ROL', 'ROL', 0);

create table if not exists closed_days (
  closed_date text primary key,
  closed_by text not null references users(id),
  opening_cash_paisa integer not null default 0,
  closing_cash_paisa integer not null default 0,
  opening_bank_paisa integer not null default 0,
  closing_bank_paisa integer not null default 0,
  notes text not null default '',
  created_at text not null default (datetime('now'))
);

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
