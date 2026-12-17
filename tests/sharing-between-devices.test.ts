import { describe, expect, it } from 'vitest';
import { staffMayWrite, type PageRight } from '../server/sharedRecords';
import { cancelSaleDocument, createEmptyFactoryState, recordSale, type FactoryState } from '../src/lib/factoryEngine';
import { applyRecords, changedRecords } from '../src/lib/factorySync';
import { createSeededFactoryState } from '../src/lib/demoData';

const sell = (s: FactoryState) =>
  recordSale(s, {
    actorName: 'Test',
    role: 'employee',
    channel: 'shop',
    partyId: s.parties[0].id,
    rollId: s.rolls.find((r) => r.suitsCount > 0)!.id,
    quantity: 1,
    unitRatePaisa: 100_000,
    paidPaisa: 100_000,
    paymentMethod: 'cash',
    date: '2026-12-15',
  }).salSerial;

const salesRights = (over: Partial<PageRight> = {}): PageRight[] => [{ page_key: 'sales', can_add: 1, can_cancel: 0, ...over }];

describe('factory data sync', () => {
  it('rebuilds the full state on another device', () => {
    const seeded = createSeededFactoryState();
    const other = applyRecords(createEmptyFactoryState(), changedRecords(createEmptyFactoryState(), seeded));
    expect(other).toEqual(seeded);
  });

  it('sends only what a save changed, and the other device ends up identical', () => {
    const before = createSeededFactoryState();
    const after = structuredClone(before);
    const serial = sell(after);
    cancelSaleDocument(after, { actorName: 'Test', role: 'admin', serialNo: serial, reason: 'Mistake' });
    const changes = changedRecords(before, after);
    expect(changes.length).toBeLessThan(15);
    expect(applyRecords(before, changes)).toEqual(after);
  });

  it('lets staff save a sale only with the Add tick, and cancel only with the Cancel tick', () => {
    const before = createSeededFactoryState();
    const sold = structuredClone(before);
    const serial = sell(sold);
    const saleChanges = changedRecords(before, sold);
    expect(staffMayWrite(saleChanges, salesRights())).toBe(true);
    expect(staffMayWrite(saleChanges, salesRights({ can_add: 0 }))).toBe(false);

    const cancelled = structuredClone(sold);
    cancelSaleDocument(cancelled, { actorName: 'Test', role: 'employee', serialNo: serial, reason: 'Mistake' });
    const cancelChanges = changedRecords(sold, cancelled);
    expect(staffMayWrite(cancelChanges, salesRights())).toBe(false);
    expect(staffMayWrite(cancelChanges, salesRights({ can_cancel: 1 }))).toBe(true);
  });

  it('never lets staff change company settings or touch the ledger on its own', () => {
    const before = createSeededFactoryState();
    expect(staffMayWrite(changedRecords(before, { ...before, companyName: 'X' }), salesRights())).toBe(false);
    const ledger = before.ledger.map((l) => ({ ...l, debitPaisa: 0 }));
    expect(staffMayWrite(changedRecords(before, { ...before, ledger }), salesRights())).toBe(false);
  });
});
