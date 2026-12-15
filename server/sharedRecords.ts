import type { D1DatabaseLike } from './apiRoutes';

export interface SyncRecord {
  c: string;
  id: string;
  /** The record itself, as JSON text */
  d: string;
}

export interface PageRight {
  page_key: string;
  can_add: number;
  can_cancel: number;
}

const PRODUCTION = ['knitting', 'dyeing', 'pressing', 'cutting', 'packaging', 'purchases'];

/** Which screens let a staff member write each kind of record; null = written alongside any other save. */
const STAFF_PAGES: Record<string, string[] | null> = {
  sales: ['sales'],
  parties: ['parties'],
  paymentsExpenses: ['ledgers', 'expenses'],
  closedDays: ['ledgers'],
  challans: ['dyeing'],
  stageDocs: PRODUCTION,
  packagingMaterials: ['packaging'],
  settings: [],
  lots: null,
  rolls: null,
  ledger: null,
  sequences: null,
  auditLogs: null,
};

export function isValidRecord(r: unknown): r is SyncRecord {
  const rec = r as SyncRecord | null;
  if (!rec || typeof rec.c !== 'string' || typeof rec.id !== 'string' || !rec.id || typeof rec.d !== 'string') return false;
  if (!Object.hasOwn(STAFF_PAGES, rec.c)) return false;
  try {
    const data = JSON.parse(rec.d) as unknown;
    return typeof data === 'object' && data !== null;
  } catch {
    return false;
  }
}

/**
 * shortcut: checks who may write which kind of record, not the amounts inside it (the device does that maths).
 * Upgrade to running factoryEngine here if staff ever need to be treated as hostile.
 */
export function staffMayWrite(records: SyncRecord[], rights: PageRight[]): boolean {
  const has = (pages: string[], right: 'can_add' | 'can_cancel') =>
    rights.some((r) => pages.includes(r.page_key) && Boolean(r[right]));

  const restricted = records.filter((r) => STAFF_PAGES[r.c] !== null);
  if (restricted.length === 0) return false;
  return restricted.every((r) => {
    const cancelled = (JSON.parse(r.d) as { status?: string }).status === 'cancelled';
    return has(STAFF_PAGES[r.c] ?? [], cancelled ? 'can_cancel' : 'can_add');
  });
}

/** Small pages keep each request inside the free plan's 10 ms of processing. */
const PAGE_SIZE = 1000;

/** The next page of records changed after (version, seq). `n` is the order in which records were first added. */
export async function readState(db: D1DatabaseLike, since: number, after: number) {
  const [sync, page] = await db.batch([
    db.prepare('select version from factory_sync where id = ?').bind(1),
    db
      .prepare(
        `select collection as c, record_id as id, data as d, version as v, seq as n from factory_records
         where (version, seq) > (?, ?) order by version, seq limit ?`,
      )
      .bind(since, after, PAGE_SIZE),
  ]);
  return {
    version: Number(sync.results[0]?.version ?? 0),
    records: page.results,
    more: page.results.length === PAGE_SIZE,
  };
}

/** Saves all records or none. Returns the new version, or null if another device saved first. */
export async function writeState(
  db: D1DatabaseLike,
  userId: string,
  base: number,
  writeId: string,
  records: SyncRecord[],
): Promise<number | null> {
  // A retry after a dropped connection must not save twice
  const done = await db
    .prepare('select version from factory_records where write_id = ? limit 1')
    .bind(writeId)
    .first<{ version: number }>();
  if (done) return done.version;

  const [, , after] = await db.batch([
    db
      .prepare('update factory_sync set version = version + 1, write_id = ? where id = 1 and version = ?')
      .bind(writeId, base),
    db
      .prepare(
        `insert into factory_records (collection, record_id, data, version, write_id, updated_by)
         select json_extract(value, '$.c'), json_extract(value, '$.id'), json_extract(value, '$.d'), ?, ?, ?
         from json_each(?)
         where (select write_id from factory_sync where id = 1) = ?
         on conflict (collection, record_id) do update set
           data = excluded.data, version = excluded.version, write_id = excluded.write_id,
           updated_by = excluded.updated_by, updated_at = datetime('now')`,
      )
      .bind(base + 1, writeId, userId, JSON.stringify(records), writeId),
    db.prepare('select write_id from factory_sync where id = ?').bind(1),
  ]);
  return after.results[0]?.write_id === writeId ? base + 1 : null;
}
