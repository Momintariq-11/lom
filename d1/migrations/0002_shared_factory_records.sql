-- Shared factory data: every lot, roll, sale, ledger entry etc. is one JSON record that all devices read and write.
-- factory_sync.version goes up by one per save; a save only lands if the device had the latest version.

create table if not exists factory_sync (
  id integer primary key check (id = 1),
  version integer not null default 0,
  write_id text not null default ''
);

insert or ignore into factory_sync (id) values (1);

create table if not exists factory_records (
  seq integer primary key autoincrement,
  collection text not null,
  record_id text not null,
  data text not null,
  version integer not null,
  write_id text not null,
  updated_by text not null references users(id),
  updated_at text not null default (datetime('now')),
  unique (collection, record_id)
);

create index if not exists idx_factory_records_version on factory_records(version, seq);
create index if not exists idx_factory_records_write on factory_records(write_id);
