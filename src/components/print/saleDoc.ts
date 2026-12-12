import type { TranslationKey } from '../../i18n/en';
import { CHANNEL_LABEL, ITEM_KIND_LABEL } from '../../i18n/labels';
import type { FactoryState, SaleDocument } from '../../lib/factoryEngine';
import { formatMeters, formatRs } from '../../lib/format';
import type { PrintableDocumentData } from './PrintableDocumentModal';

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

export function saleStamp(sale: SaleDocument): NonNullable<PrintableDocumentData['stamp']> {
  if (sale.status === 'cancelled') return 'CANCELLED';
  if (sale.paidPaisa >= sale.totalPaisa) return 'PAID';
  return sale.paidPaisa > 0 ? 'PART PAID' : 'UNPAID';
}

/** Builds the printable receipt for a sale, so the Dashboard and Sell screens print the exact same slip. */
export function saleToPrintDoc(sale: SaleDocument, state: FactoryState, t: Translate): PrintableDocumentData {
  const party = state.parties.find((p) => p.id === sale.partyId)?.name ?? t('fieldCustomer');
  const lot = state.lots.find((l) => l.id === sale.lotId);
  const isSuit = sale.itemKind === 'suit';
  // Same integer formula the engine used for the gross line (before discount)
  const grossPaisa = isSuit ? sale.quantity * sale.unitRatePaisa : Math.round((sale.quantity * sale.unitRatePaisa) / 100);
  const items = [
    {
      label: [lot?.lotCode, lot?.fabricName, t(ITEM_KIND_LABEL[sale.itemKind])].filter(Boolean).join(' · '),
      qty: isSuit ? t('unitSuits', { n: sale.quantity }) : formatMeters(sale.quantity),
      rate: formatRs(sale.unitRatePaisa),
      amount: formatRs(grossPaisa),
    },
  ];
  if (sale.discountPaisa > 0) {
    items.push({ label: t('fieldDiscount'), qty: '', rate: '—', amount: `- ${formatRs(sale.discountPaisa)}` });
  }
  const due = sale.totalPaisa - sale.paidPaisa;
  const notes = [
    `${t('colChannel')}: ${t(CHANNEL_LABEL[sale.channel])}`,
    due > 0 && sale.status === 'active' ? `${t('colBalanceDue')}: ${formatRs(due)}` : '',
    sale.cancelReason ? t('printCancelledNote', { reason: sale.cancelReason }) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    title: t('printSaleInvoice'),
    serialNo: sale.serialNo,
    date: sale.date,
    partyName: party,
    stamp: saleStamp(sale),
    items,
    totalLabel: t('printInvoiceTotal'),
    totalValue: formatRs(sale.totalPaisa),
    notes,
  };
}
