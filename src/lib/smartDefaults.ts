import { useState } from 'react';
import type { FactoryState, PartyType } from './factoryEngine';

/**
 * "Best guess" values that pre-fill forms so staff only check and tap Save.
 * Display-side only: nothing here posts to the ledger or changes stock; every value still
 * goes through the factory engine's own validation when the form is saved.
 */

/** Next lot code after the highest LOT-### in use (LOT-042 -> LOT-043); keeps the zero padding. */
export function nextLotCode(state: Pick<FactoryState, 'lots'>): string {
  let max = 0;
  let width = 3;
  for (const lot of state.lots) {
    const m = /^LOT-(\d+)$/.exec(lot.lotCode);
    if (m) {
      max = Math.max(max, Number(m[1]));
      width = Math.max(width, m[1].length);
    }
  }
  return `LOT-${String(max + 1).padStart(width, '0')}`;
}

/** Shade codes compare case- and space-insensitively ("ea-f639 " == "EA-F639"). */
export function normalizeColorCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '');
}

/** The colour last saved with this shade code on any lot, so a repeat code fills its colour in by itself. */
export function colorForCode(state: Pick<FactoryState, 'lots'>, code: string): string | null {
  const key = normalizeColorCode(code);
  if (!key) return null;
  for (let i = state.lots.length - 1; i >= 0; i -= 1) {
    const lot = state.lots[i];
    if (lot.colorHex && lot.colorCode && normalizeColorCode(lot.colorCode) === key) return lot.colorHex;
  }
  return null;
}

/** Every shade code used so far (newest first, no duplicates) for the code field's suggestions. */
export function knownColorCodes(state: Pick<FactoryState, 'lots'>): { code: string; hex: string }[] {
  const seen = new Set<string>();
  const out: { code: string; hex: string }[] = [];
  for (let i = state.lots.length - 1; i >= 0; i -= 1) {
    const { colorCode, colorHex } = state.lots[i];
    if (!colorCode || !colorHex) continue;
    const key = normalizeColorCode(colorCode);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ code: colorCode, hex: colorHex });
  }
  return out;
}

/** Paisa -> a plain Rupee string for a form input ("1900", "52.5"); never shows float noise. */
export function paisaToInput(paisa: number): string {
  return String(Math.round(paisa) / 100);
}

/** Last active grey-cloth purchase: supplier, fabric and Rs/m rate (paisa per cm == Rs per m). */
export function lastClothPurchase(state: Pick<FactoryState, 'stageDocs' | 'lots'>) {
  const doc = [...state.stageDocs].reverse().find((d) => d.docType === 'PUR' && d.stage === 'grey_cloth' && d.status === 'active' && d.outputQty > 0);
  if (!doc) return null;
  const lot = state.lots.find((l) => l.id === doc.lotId);
  return {
    supplierId: doc.partyId,
    fabricName: lot?.fabricName ?? null,
    rateRs: String(Math.round((doc.costPaisa / doc.outputQty) * 100) / 100),
  };
}

/** Last active sale, optionally of the same item kind and/or channel, for party / channel / rate suggestions. */
export function lastSale(state: Pick<FactoryState, 'sales'>, itemKind?: 'suit' | 'cloth', channel?: 'shop' | 'wholesale') {
  return (
    [...state.sales]
      .reverse()
      .find(
        (s) =>
          s.status === 'active' &&
          (!itemKind || (itemKind === 'suit' ? s.itemKind === 'suit' : s.itemKind !== 'suit')) &&
          (!channel || s.channel === channel),
      ) ?? null
  );
}

/** Default wholesale discount when the owner has not set one: 10% below shop rate. */
export const DEFAULT_WHOLESALE_BP = 1000;

export function wholesaleBp(state: Pick<FactoryState, 'wholesaleDiscountBp'>): number {
  const bp = state.wholesaleDiscountBp;
  return typeof bp === 'number' && Number.isFinite(bp) && bp >= 0 && bp < 10000 ? Math.round(bp) : DEFAULT_WHOLESALE_BP;
}

/**
 * Suggested unit rate (paisa) for a sale: the last shop rate for this kind of item, and for wholesale
 * that shop rate minus the owner's wholesale discount. If only wholesale sales exist, the shop rate is
 * worked back from them so the discount is never applied twice.
 */
export function suggestedSaleRatePaisa(
  state: Pick<FactoryState, 'sales' | 'wholesaleDiscountBp'>,
  itemKind: 'suit' | 'cloth',
  channel: 'shop' | 'wholesale',
): number | null {
  const bp = wholesaleBp(state);
  const shop = lastSale(state, itemKind, 'shop');
  const wholesale = shop ? null : lastSale(state, itemKind, 'wholesale');
  if (!shop && !wholesale) return null;
  const shopRate = shop ? shop.unitRatePaisa : Math.round((wholesale!.unitRatePaisa * 10000) / (10000 - bp));
  return channel === 'wholesale' ? Math.round((shopRate * (10000 - bp)) / 10000) : shopRate;
}

/** On leaving a field: "0.1" -> "0.10", "12" -> "12.00" (places=2), or whole numbers (places=0). Blank stays blank. */
export function tidyNumberInput(value: string, places: number): string {
  if (value.trim() === '') return value;
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(places) : value;
}

/** Wholesalers are billed on the wholesale channel, everyone else at the shop. */
export function channelForParty(partyType: PartyType | undefined): 'shop' | 'wholesale' {
  return partyType === 'wholesaler' ? 'wholesale' : 'shop';
}

/** Last dyeing challan: who dyed, at what rate, on which basis. */
export function lastDyeingChallan(state: Pick<FactoryState, 'challans'>) {
  const c = [...state.challans].reverse().find((x) => x.stage === 'dyeing' && x.status !== 'cancelled');
  return c ? { dyerId: c.partyId, rateRs: paisaToInput(c.ratePaisa), basis: c.chargeBasis === 'received' ? ('received' as const) : ('sent' as const) } : null;
}

/** Form input -> integer units the engine uses (Rs->paisa x100, m->cm x100, kg->g x1000); blank/invalid -> 0. */
export function toInt(input: string, scale: number): number {
  const n = Number(input);
  return Number.isFinite(n) ? Math.round(n * scale) : 0;
}

/** Suits that fit in the cut cloth (whole suits only); 0 when inputs are blank or invalid. */
export function suitsThatFit(cutMeters: string, metersPerSuit: string): number {
  const cut = Math.round(Number(cutMeters) * 100);
  const per = Math.round(Number(metersPerSuit) * 100);
  return cut > 0 && per > 0 ? Math.floor(cut / per) : 0;
}

/**
 * A form value that follows its suggested `auto` value until the person types over it.
 * `isValid` lets a chosen option fall back to the suggestion once it disappears (e.g. a roll used up).
 */
export function useAutoField(auto: string, isValid?: (v: string) => boolean) {
  const [manual, setManual] = useState<string | null>(null);
  const useManual = manual !== null && (!isValid || isValid(manual));
  return {
    value: useManual ? manual : auto,
    isAuto: !useManual,
    set: (v: string) => setManual(v),
    reset: () => setManual(null),
  };
}
