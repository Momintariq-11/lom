import { describe, expect, it } from 'vitest';
import { createEmptyFactoryState, purchaseClothOrYarn, recordSale } from '../src/lib/factoryEngine';
import { createSeededFactoryState } from './sampleFactoryData';
import { DEFAULT_WHOLESALE_BP, channelForParty, colorForCode, suggestedSaleRatePaisa, tidyNumberInput, wholesaleBp, knownColorCodes, lastClothPurchase, lastSale, nextLotCode, paisaToInput, suitsThatFit, toInt } from '../src/lib/smartDefaults';

describe('smart form defaults', () => {
  it('suggests the next lot code after the highest one, keeping padding', () => {
    expect(nextLotCode({ lots: [] })).toBe('LOT-001');
    const lots = ['LOT-040', 'LOT-042', 'LOT-041', 'SPECIAL'].map((lotCode, i) => ({ id: String(i), lotCode, fabricName: '', supplierId: '', totalCostPaisa: 0, status: 'active' as const }));
    expect(nextLotCode({ lots })).toBe('LOT-043');
  });

  it('converts paisa to a clean rupee input string', () => {
    expect(paisaToInput(190000)).toBe('1900');
    expect(paisaToInput(5250)).toBe('52.5');
    expect(paisaToInput(0)).toBe('0');
  });

  it('turns form inputs into the engine integer units', () => {
    expect(toInt('240.5', 100)).toBe(24050);
    expect(toInt('2.5', 1000)).toBe(2500);
    expect(toInt('', 100)).toBe(0);
    expect(toInt('abc', 100)).toBe(0);
    // 0.1 + 0.2 style float noise must not leak into paisa
    expect(toInt('19.99', 100)).toBe(1999);
  });

  it('counts only whole suits that fit in the cut cloth', () => {
    expect(suitsThatFit('200', '4')).toBe(50);
    expect(suitsThatFit('199', '4')).toBe(49);
    expect(suitsThatFit('10', '0.25')).toBe(40);
    expect(suitsThatFit('', '4')).toBe(0);
    expect(suitsThatFit('100', '0')).toBe(0);
  });

  it('bills wholesalers on wholesale and everyone else at the shop', () => {
    expect(channelForParty('wholesaler')).toBe('wholesale');
    expect(channelForParty('shop_customer')).toBe('shop');
    expect(channelForParty(undefined)).toBe('shop');
  });

  it('reads the last purchase rate per meter and last sale back from engine records', () => {
    const state = createEmptyFactoryState();
    state.parties.push(
      { id: 'sup', name: 'Supplier', partyType: 'supplier', phone: '', city: '' },
      { id: 'cus', name: 'Customer', partyType: 'wholesaler', phone: '', city: '' },
    );
    expect(lastClothPurchase(state)).toBeNull();
    const pur = purchaseClothOrYarn(state, {
      actorName: 'T', role: 'admin', lotCode: 'LOT-001', fabricName: 'Boski', supplierId: 'sup',
      materialType: 'grey_cloth', quantity: 50000, ratePerUnitPaisa: 24050, date: '2026-12-01',
    });
    expect(lastClothPurchase(state)).toEqual({ supplierId: 'sup', fabricName: 'Boski', rateRs: '240.5' });

    recordSale(state, {
      actorName: 'T', role: 'admin', channel: 'wholesale', partyId: 'cus', rollId: pur.rollId,
      quantity: 1000, unitRatePaisa: 30000, discountPaisa: 0, paidPaisa: 0, paymentMethod: 'credit', date: '2026-12-02',
    });
    expect(lastSale(state, 'cloth')?.partyId).toBe('cus');
    expect(lastSale(state, 'suit')).toBeNull();
  });

  it('remembers a shade code and fills its colour in again', () => {
    const lot = (id: string, colorCode?: string, colorHex?: string) => ({ id, lotCode: id, fabricName: '', supplierId: '', totalCostPaisa: 0, status: 'active' as const, colorCode, colorHex });
    const state = { lots: [lot('1', 'EA-F639', '#111111'), lot('2'), lot('3', 'EA-6986', '#222222'), lot('4', 'ea-f639', '#333333')] };
    expect(colorForCode(state, ' EA-F639 ')).toBe('#333333'); // newest wins, case/space-insensitive
    expect(colorForCode(state, 'EA-6986')).toBe('#222222');
    expect(colorForCode(state, 'EA-0000')).toBeNull();
    expect(colorForCode(state, '')).toBeNull();
    expect(knownColorCodes(state).map((c) => c.code)).toEqual(['ea-f639', 'EA-6986']);
  });

  it('prices wholesale below the last shop rate by the owner discount', () => {
    const sale = (channel: 'shop' | 'wholesale', unitRatePaisa: number, itemKind: 'suit' | 'open_cloth' = 'suit') =>
      ({ status: 'active', channel, unitRatePaisa, itemKind }) as never;
    const shopOnly = { sales: [sale('shop', 190000)] };
    expect(suggestedSaleRatePaisa(shopOnly, 'suit', 'shop')).toBe(190000);
    expect(suggestedSaleRatePaisa(shopOnly, 'suit', 'wholesale')).toBe(171000); // default 10% off
    expect(suggestedSaleRatePaisa({ ...shopOnly, wholesaleDiscountBp: 1200 }, 'suit', 'wholesale')).toBe(167200); // 12% off
    // only a wholesale sale known: work the shop rate back, never discount twice
    const wholesaleOnly = { sales: [sale('wholesale', 171000)] };
    expect(suggestedSaleRatePaisa(wholesaleOnly, 'suit', 'shop')).toBe(190000);
    expect(suggestedSaleRatePaisa(wholesaleOnly, 'suit', 'wholesale')).toBe(171000);
    expect(suggestedSaleRatePaisa(shopOnly, 'cloth', 'shop')).toBeNull();
    expect(wholesaleBp({})).toBe(DEFAULT_WHOLESALE_BP);
    expect(wholesaleBp({ wholesaleDiscountBp: -5 })).toBe(DEFAULT_WHOLESALE_BP);
  });

  it('tidies number inputs to fixed decimals when leaving a field', () => {
    expect(tidyNumberInput('0.1', 2)).toBe('0.10');
    expect(tidyNumberInput('12', 2)).toBe('12.00');
    expect(tidyNumberInput('3.7', 0)).toBe('4');
    expect(tidyNumberInput('', 2)).toBe('');
    expect(tidyNumberInput('abc', 2)).toBe('abc');
  });

  it('works on the seeded demo factory without throwing', () => {
    const state = createSeededFactoryState();
    expect(nextLotCode(state)).toMatch(/^LOT-\d{3,}$/);
    expect(colorForCode(state, 'EA-F639')).toBe('#2f6f5e');
  });
});
