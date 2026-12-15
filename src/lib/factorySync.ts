import type { SyncRecord } from '../../server/sharedRecords';
import type { FactoryState } from './factoryEngine';

const LISTS = [
  'parties',
  'lots',
  'rolls',
  'challans',
  'stageDocs',
  'sales',
  'paymentsExpenses',
  'ledger',
  'closedDays',
  'auditLogs',
] as const;

const settingsOf = (s: FactoryState) => ({
  companyName: s.companyName,
  companyPhone: s.companyPhone,
  companyAddress: s.companyAddress,
  wholesaleDiscountBp: s.wholesaleDiscountBp,
});

const idOf = (row: object) => String('id' in row ? row.id : (row as { date: string }).date);

function toRecords(s: FactoryState): SyncRecord[] {
  return [
    { c: 'settings', id: 'all', d: JSON.stringify(settingsOf(s)) },
    { c: 'sequences', id: 'all', d: JSON.stringify(s.sequences) },
    { c: 'packagingMaterials', id: 'all', d: JSON.stringify(s.packagingMaterials) },
    ...LISTS.flatMap((c) => s[c].map((row) => ({ c, id: idOf(row), d: JSON.stringify(row) }))),
  ];
}

/** Records that were added or changed between two states (the engine never deletes any). */
export function changedRecords(before: FactoryState, after: FactoryState): SyncRecord[] {
  const old = new Map(toRecords(before).map((r) => [`${r.c}/${r.id}`, r.d]));
  return toRecords(after).filter((r) => old.get(`${r.c}/${r.id}`) !== r.d);
}

/** A copy of the state with records from the server added or replaced. */
export function applyRecords(state: FactoryState, records: SyncRecord[]): FactoryState {
  const next = { ...state };
  for (const r of records) {
    if (r.c === 'settings') Object.assign(next, JSON.parse(r.d));
    if (r.c === 'sequences') next.sequences = JSON.parse(r.d);
    if (r.c === 'packagingMaterials') next.packagingMaterials = JSON.parse(r.d);
  }
  for (const c of LISTS) {
    const incoming = records.filter((r) => r.c === c);
    if (incoming.length === 0) continue;
    const rows = new Map<string, unknown>(state[c].map((row) => [idOf(row), row]));
    for (const r of incoming) rows.set(r.id, JSON.parse(r.d));
    Object.assign(next, { [c]: [...rows.values()] });
  }
  // The engine keeps the newest audit entry first
  next.auditLogs = [...next.auditLogs].sort((a, b) => b.id - a.id);
  return next;
}
