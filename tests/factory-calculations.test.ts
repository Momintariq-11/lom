import { describe, expect, it } from 'vitest';
import {
  cancelPurchaseDocument,
  cancelSaleDocument,
  closeBusinessDay,
  createEmptyFactoryState,
  issueToDyeing,
  purchaseClothOrYarn,
  receiveFromDyeing,
  recordCuttingAndStitching,
  recordPackaging,
  recordPaymentOrExpense,
  recordPressing,
  recordSale,
  verifyLedgerBalances,
} from '../src/lib/factoryEngine';

describe('LOM Factory Engine — Section 3 Costing & Accounting Invariants', () => {
  it('passes the exact Section 3 end-to-end costing & profit test', () => {
    const state = createEmptyFactoryState();
    state.parties.push(
      { id: 'sup-1', name: 'Al-Karam Grey', partyType: 'supplier', phone: '', city: 'Faisalabad' },
      { id: 'dyer-1', name: 'Bismillah Dyeing', partyType: 'dyer', phone: '', city: 'Faisalabad' },
      { id: 'ws-1', name: 'Lahore Wholesale', partyType: 'wholesaler', phone: '', city: 'Lahore' },
      { id: 'shop-1', name: 'Walk-in Shop', partyType: 'shop_customer', phone: '', city: 'Faisalabad' },
    );

    // 1. Buy 1000 m grey cloth at Rs 200/m = Rs 200,000
    const pur = purchaseClothOrYarn(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      lotCode: 'LOT-041',
      fabricName: 'Nylon Cotton',
      supplierId: 'sup-1',
      materialType: 'grey_cloth',
      quantity: 100_000, // 1000 m in cm
      ratePerUnitPaisa: 20_000, // Rs 200/m
      date: '2026-12-11',
    });
    expect(pur.totalCostPaisa).toBe(20_000_000); // Rs 200,000

    // 2. Send 1000 m to dyeing. Receive 900 m. Dyeing Rs 50/m on sent meters = Rs 50,000
    const iss = issueToDyeing(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      rollId: pur.rollId,
      dyerId: 'dyer-1',
      metersCm: 100_000,
      ratePerMeterPaisa: 5_000, // Rs 50/m
      chargeBasis: 'sent',
      date: '2026-12-11',
    });
    const rcv = receiveFromDyeing(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      challanId: iss.challanId,
      receivedCm: 90_000, // 900 m
      date: '2026-12-11',
    });
    expect(rcv.dyeingCostPaisa).toBe(5_000_000); // Rs 50,000

    // 3. Press: 900 m in, 1000 m out. Cost Rs 5,000. Barhoti +100 m (11.11%). Cost/m = Rs 255
    const press = recordPressing(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      rollId: pur.rollId,
      inputCm: 90_000,
      outputCm: 100_000,
      pressingCostPaisa: 500_000, // Rs 5,000
      date: '2026-12-11',
    });
    expect(press.barhotiCm).toBe(10_000); // +100 m
    expect(press.barhotiPct).toBe(11.11);
    expect(press.costPerMeterPaisa).toBe(25_500); // Rs 255

    // 4. Cut at 4 m per suit = 250 suits. Stitching Rs 300/suit = Rs 75,000
    const cut = recordCuttingAndStitching(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      rollId: pur.rollId,
      cutCm: 100_000,
      cmPerSuit: 400,
      suitsCount: 250,
      leftoverDisposition: 'waste',
      stitchingCostPerSuitPaisa: 30_000, // Rs 300/suit
      date: '2026-12-11',
    });

    // 5. Packaging Rs 40/suit = Rs 10,000. Total cost Rs 340,000 = Rs 1,360/suit
    const pkg = recordPackaging(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      suitsRollId: cut.suitsRollId,
      suitsCount: 250,
      materialCostPerSuitPaisa: 4_000, // Rs 40/suit
      materialsLabel: 'Ribbon + Shopper',
      date: '2026-12-11',
    });
    expect(pkg.totalPackagingPaisa).toBe(1_000_000); // Rs 10,000
    expect(pkg.unitSuitCostPaisa).toBe(136_000); // Rs 1,360/suit

    // 6. Sell 200 to wholesaler at Rs 1,600 and 50 at shop at Rs 1,900 -> Revenue Rs 415,000
    const wsSale = recordSale(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      channel: 'wholesale',
      partyId: 'ws-1',
      rollId: cut.suitsRollId,
      quantity: 200,
      unitRatePaisa: 160_000,
      paidPaisa: 32_000_000,
      paymentMethod: 'bank',
      date: '2026-12-11',
    });
    const shopSale = recordSale(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      channel: 'shop',
      partyId: 'shop-1',
      rollId: cut.suitsRollId,
      quantity: 50,
      unitRatePaisa: 190_000,
      paidPaisa: 9_500_000,
      paymentMethod: 'cash',
      date: '2026-12-11',
    });

    const totalRevenue = wsSale.totalPaisa + shopSale.totalPaisa;
    const totalProfit = wsSale.profitPaisa + shopSale.profitPaisa;
    const totalCogs = wsSale.cogsPaisa + shopSale.cogsPaisa;
    const marginPct = Number(((totalProfit / totalRevenue) * 100).toFixed(2));
    const markupPct = Number(((totalProfit / totalCogs) * 100).toFixed(2));

    expect(totalRevenue).toBe(41_500_000); // Rs 415,000
    expect(totalCogs).toBe(34_000_000); // Rs 340,000
    expect(totalProfit).toBe(7_500_000); // Rs 75,000
    expect(marginPct).toBe(18.07);
    expect(markupPct).toBe(22.06);

    // Double-entry ledger always balances
    const ledgerCheck = verifyLedgerBalances(state);
    expect(ledgerCheck.balanced).toBe(true);
    expect(ledgerCheck.totalDebits).toBe(ledgerCheck.totalCredits);
  });

  it('prevents negative stock, enforces downstream cancellation locks, and reverses cancelled sales', () => {
    const state = createEmptyFactoryState();
    state.parties.push(
      { id: 'sup-1', name: 'Supplier A', partyType: 'supplier', phone: '', city: 'Faisalabad' },
      { id: 'shop-1', name: 'Walk-in', partyType: 'shop_customer', phone: '', city: 'Faisalabad' },
    );

    const pur = purchaseClothOrYarn(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      lotCode: 'LOT-050',
      fabricName: 'Lawn',
      supplierId: 'sup-1',
      materialType: 'grey_cloth',
      quantity: 10_000, // 100 m
      ratePerUnitPaisa: 20_000,
      date: '2026-12-11',
    });

    // Cannot sell beyond 100 m
    expect(() =>
      recordSale(state, {
        actorName: 'Hamza Noor',
        role: 'admin',
        channel: 'shop',
        partyId: 'shop-1',
        rollId: pur.rollId,
        quantity: 12_000,
        unitRatePaisa: 25_000,
        paidPaisa: 0,
        paymentMethod: 'credit',
        date: '2026-12-11',
      }),
    ).toThrow(/beyond available/i);

    const sale = recordSale(state, {
      actorName: 'Tariq Mahmood',
      role: 'employee',
      channel: 'shop',
      partyId: 'shop-1',
      rollId: pur.rollId,
      quantity: 4_000, // 40 m
      unitRatePaisa: 25_000,
      paidPaisa: 1_000_000,
      paymentMethod: 'cash',
      date: '2026-12-11',
    });

    // Cannot cancel purchase while active sale exists
    expect(() =>
      cancelPurchaseDocument(state, {
        actorName: 'Hamza Noor',
        role: 'admin',
        serialNo: pur.purSerial,
        reason: 'Wrong entry',
      }),
    ).toThrow(/downstream/i);

    // Cancel sale -> restores 40 m back to 100 m and reverses ledger
    cancelSaleDocument(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      serialNo: sale.salSerial,
      reason: 'Customer returned order',
    });
    expect(state.rolls.find((r) => r.id === pur.rollId)!.metersCm).toBe(10_000);
    expect(verifyLedgerBalances(state).balanced).toBe(true);

    // Now purchase can be cancelled cleanly
    cancelPurchaseDocument(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      serialNo: pur.purSerial,
      reason: 'Cancelled after sale reversal',
    });
    expect(state.rolls.find((r) => r.id === pur.rollId)!.metersCm).toBe(0);
    expect(verifyLedgerBalances(state).balanced).toBe(true);
  });

  it('blocks employees from posting on closed days while allowing admin with written reason', () => {
    const state = createEmptyFactoryState();
    closeBusinessDay(state, { date: '2026-12-10', closedBy: 'Hamza Noor' });

    expect(() =>
      recordPaymentOrExpense(state, {
        actorName: 'Tariq Mahmood',
        role: 'employee',
        docType: 'EXP',
        direction: 'out',
        accountType: 'cash',
        category: 'Electricity',
        amountPaisa: 500_000,
        date: '2026-12-10',
      }),
    ).toThrow(/closed/i);

    const expSerial = recordPaymentOrExpense(state, {
      actorName: 'Hamza Noor',
      role: 'admin',
      docType: 'EXP',
      direction: 'out',
      accountType: 'cash',
      category: 'Electricity',
      amountPaisa: 500_000,
      date: '2026-12-10',
      closedDayReason: 'Late utility bill verified',
    });
    expect(expSerial).toBe('EXP-0001');
  });
});
