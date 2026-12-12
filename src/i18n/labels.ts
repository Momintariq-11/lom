import type { PartyType, ProductionStage } from '../lib/factoryEngine';
import type { PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import type { TranslationKey } from './en';

/** Translation keys for engine enum values, so tables never show raw ids like `shop_customer`. */
export const STAGE_LABEL: Record<ProductionStage, TranslationKey> = {
  grey_cloth: 'stageGreyCloth',
  knitting: 'stageKnitting',
  dyeing: 'stageDyeing',
  received_dyeing: 'stageReceivedDyeing',
  pressing: 'stagePressing',
  cutting: 'stageCutting',
  packaging: 'stagePackaging',
  ready_sold: 'stageReadySold',
};

export const PARTY_TYPE_LABEL: Record<PartyType, TranslationKey> = {
  supplier: 'partySupplier',
  dyer: 'partyDyer',
  knitter: 'partyKnitter',
  stitcher: 'partyStitcher',
  wholesaler: 'partyWholesaler',
  shop_customer: 'partyShopCustomer',
  worker: 'partyWorker',
};

export const CHANNEL_LABEL: Record<'shop' | 'wholesale', TranslationKey> = {
  shop: 'channelShop',
  wholesale: 'channelWholesale',
};

export const ACCOUNT_LABEL: Record<'cash' | 'bank', TranslationKey> = {
  cash: 'acctCash',
  bank: 'acctBank',
};

export const LOT_STATUS_LABEL: Record<'active' | 'completed' | 'cancelled', TranslationKey> = {
  active: 'lotStatusActive',
  completed: 'lotStatusCompleted',
  cancelled: 'statusCancelled',
};

export const ITEM_KIND_LABEL: Record<'suit' | 'open_cloth' | 'remnant', TranslationKey> = {
  suit: 'itemSuit',
  open_cloth: 'itemOpenCloth',
  remnant: 'remnantTag',
};

export const STAMP_LABEL: Record<NonNullable<PrintableDocumentData['stamp']>, TranslationKey> = {
  PAID: 'statusPaid',
  'PART PAID': 'statusPartPaid',
  UNPAID: 'statusUnpaid',
  CANCELLED: 'statusCancelled',
};

/** Seeded packaging materials get a translated label; admin-added custom names show as typed. */
export const MATERIAL_LABEL: Record<string, TranslationKey | undefined> = {
  Ribbon: 'matRibbon',
  'Shopper bag': 'matShopper',
  'Cloth bag': 'matClothBag',
  'Outer bag': 'matOuterBag',
};
