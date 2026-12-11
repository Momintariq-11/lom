-- LOM Textile Factory Management System
-- Phases 3-5: Parties, Lots, Rolls, Production Stages, Purchases, Sales, Double-Entry Ledgers, Expenses & Costing
-- All money is integer paisa; all cloth lengths are integer centimetres; yarn weight is integer grams.

create table if not exists parties (
  id text primary key,
  name text not null,
  party_type text not null check (party_type in ('supplier', 'dyer', 'knitter', 'stitcher', 'wholesaler', 'shop_customer', 'worker')),
  phone text not null default '',
  city text not null default '',
  opening_balance_paisa integer not null default 0,
  created_at text not null default (datetime('now'))
);

create table if not exists lots (
  id text primary key,
  lot_code text unique not null,
  fabric_name text not null,
  supplier_id text references parties(id),
  total_cost_paisa integer not null default 0,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  created_at text not null default (datetime('now'))
);

create table if not exists rolls (
  id text primary key,
  roll_code text unique not null,
  lot_id text not null references lots(id),
  stage text not null check (stage in ('grey_cloth', 'knitting', 'dyeing', 'received_dyeing', 'pressing', 'cutting', 'packaging', 'ready_sold')),
  location text not null default 'Factory Floor',
  party_id text references parties(id),
  meters_cm integer not null default 0 check (meters_cm >= 0),
  suits_count integer not null default 0 check (suits_count >= 0),
  cost_paisa integer not null default 0,
  is_remnant integer not null default 0 check (is_remnant in (0, 1)),
  repeat_fault integer not null default 0 check (repeat_fault in (0, 1)),
  created_at text not null default (datetime('now'))
);

create table if not exists stage_jobs (
  id text primary key,
  serial_no text unique not null,
  doc_type text not null check (doc_type in ('PUR', 'ISS', 'RCV', 'JOB')),
  lot_id text not null references lots(id),
  roll_id text references rolls(id),
  stage text not null,
  execution_mode text not null default 'in_house' check (execution_mode in ('in_house', 'outside_party')),
  party_id text references parties(id),
  charge_basis text not null default 'sent' check (charge_basis in ('sent', 'received', 'per_suit')),
  input_qty integer not null default 0,
  output_qty integer not null default 0,
  waste_qty integer not null default 0,
  barhoti_cm integer not null default 0,
  rate_paisa integer not null default 0,
  total_cost_paisa integer not null default 0,
  job_date text not null,
  notes text not null default '',
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancel_reason text not null default '',
  created_by text references users(id),
  created_at text not null default (datetime('now'))
);

create table if not exists sales (
  id text primary key,
  serial_no text unique not null,
  channel text not null check (channel in ('shop', 'wholesale')),
  party_id text references parties(id),
  lot_id text references lots(id),
  roll_id text references rolls(id),
  item_kind text not null check (item_kind in ('suit', 'open_cloth', 'remnant')),
  quantity integer not null check (quantity > 0),
  unit_rate_paisa integer not null check (unit_rate_paisa >= 0),
  unit_cost_paisa integer not null default 0,
  discount_paisa integer not null default 0,
  total_paisa integer not null check (total_paisa >= 0),
  paid_paisa integer not null default 0,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'bank', 'credit')),
  sale_date text not null,
  notes text not null default '',
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancel_reason text not null default '',
  created_by text references users(id),
  created_at text not null default (datetime('now'))
);

create table if not exists payments_expenses (
  id text primary key,
  serial_no text unique not null,
  doc_type text not null check (doc_type in ('PAY', 'EXP')),
  direction text not null check (direction in ('in', 'out')),
  account_type text not null check (account_type in ('cash', 'bank')),
  party_id text references parties(id),
  lot_id text references lots(id),
  category text not null default 'general',
  amount_paisa integer not null check (amount_paisa > 0),
  entry_date text not null,
  notes text not null default '',
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancel_reason text not null default '',
  created_by text references users(id),
  created_at text not null default (datetime('now'))
);

create table if not exists ledger_entries (
  id integer primary key autoincrement,
  account_key text not null,
  entry_date text not null,
  serial_no text not null,
  description text not null,
  debit_paisa integer not null default 0,
  credit_paisa integer not null default 0,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_at text not null default (datetime('now'))
);

create index if not exists idx_ledger_account on ledger_entries(account_key, entry_date);
