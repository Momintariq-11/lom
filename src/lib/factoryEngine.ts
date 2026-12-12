// Pure Integer-Paisa & Integer-Centimetre Textile Factory Engine
// All money = integer paisa (100 paisa = Rs 1)
// All cloth length = integer cm (100 cm = 1 m)

export type DocPrefix = 'PUR' | 'ISS' | 'RCV' | 'JOB' | 'SAL' | 'PAY' | 'EXP' | 'ROL';
export type ProductionStage =
  | 'grey_cloth'
  | 'knitting'
  | 'dyeing'
  | 'received_dyeing'
  | 'pressing'
  | 'cutting'
  | 'packaging'
  | 'ready_sold';

export type PartyType =
  | 'supplier'
  | 'dyer'
  | 'knitter'
  | 'stitcher'
  | 'wholesaler'
  | 'shop_customer'
  | 'worker';

export interface Party {
  id: string;
  name: string;
  partyType: PartyType;
  phone: string;
  city: string;
}

export interface Lot {
  id: string;
  lotCode: string;
  fabricName: string;
  supplierId: string;
  totalCostPaisa: number;
  status: 'active' | 'completed' | 'cancelled';
  /** Display only (no costing effect): the lot's shade code, e.g. "EA-F639", and its swatch colour. */
  colorCode?: string;
  colorHex?: string;
}

export interface Roll {
  id: string;
  rollCode: string;
  lotId: string;
  stage: ProductionStage;
  location: string;
  partyId: string | null;
  metersCm: number;
  yarnGrams: number;
  suitsCount: number;
  costPaisa: number;
  isRemnant: boolean;
  repeatFault: boolean;
  sourceDocSerial: string;
  history: string[];
}

export interface OutsideChallan {
  id: string;
  issSerial: string;
  lotId: string;
  rollId: string;
  stage: 'knitting' | 'dyeing' | 'cutting';
  partyId: string;
  sentQty: number; // cm or grams
  receivedQty: number;
  wasteQty: number;
  chargeBasis: 'sent' | 'received' | 'per_suit';
  ratePaisa: number;
  status: 'open' | 'partial' | 'closed' | 'cancelled';
  issueDate: string;
}

export interface StageDocument {
  id: string;
  serialNo: string;
  docType: 'PUR' | 'ISS' | 'RCV' | 'JOB';
  stage: ProductionStage;
  lotId: string;
  rollId: string;
  partyId: string | null;
  inputQty: number;
  outputQty: number;
  wasteQty: number;
  barhotiCm: number;
  costPaisa: number;
  date: string;
  notes: string;
  status: 'active' | 'cancelled';
  cancelReason?: string;
}

export interface SaleDocument {
  id: string;
  serialNo: string;
  channel: 'shop' | 'wholesale';
  partyId: string;
  lotId: string;
  rollId: string;
  itemKind: 'suit' | 'open_cloth' | 'remnant';
  quantity: number; // suits or cm
  unitRatePaisa: number;
  unitCostPaisa: number;
  discountPaisa: number;
  totalPaisa: number;
  paidPaisa: number;
  paymentMethod: 'cash' | 'bank' | 'credit';
  date: string;
  notes: string;
  status: 'active' | 'cancelled';
  cancelReason?: string;
}

export interface PaymentOrExpenseDoc {
  id: string;
  serialNo: string;
  docType: 'PAY' | 'EXP';
  direction: 'in' | 'out';
  accountType: 'cash' | 'bank';
  partyId: string | null;
  lotId: string | null;
  category: string;
  amountPaisa: number;
  date: string;
  notes: string;
  status: 'active' | 'cancelled';
  cancelReason?: string;
}

export interface LedgerEntry {
  id: number;
  accountKey: string; // 'cash', 'bank', 'inventory', 'sales', 'cogs', 'expenses', or 'party:<id>'
  date: string;
  serialNo: string;
  description: string;
  debitPaisa: number;
  creditPaisa: number;
  status: 'active' | 'cancelled';
}

export interface EngineAuditEntry {
  id: number;
  actorName: string;
  action: 'added' | 'edited' | 'cancelled';
  tableName: string;
  recordId: string;
  serialNo: string;
  reason: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  createdAt: string;
}

export interface ClosedDayRecord {
  date: string;
  closedBy: string;
  openingCashPaisa: number;
  closingCashPaisa: number;
  openingBankPaisa: number;
  closingBankPaisa: number;
}

export interface FactoryState {
  companyName: string;
  companyPhone: string;
  companyAddress: string;
  packagingMaterials: string[];
  sequences: Record<DocPrefix, number>;
  parties: Party[];
  lots: Lot[];
  rolls: Roll[];
  challans: OutsideChallan[];
  stageDocs: StageDocument[];
  sales: SaleDocument[];
  paymentsExpenses: PaymentOrExpenseDoc[];
  ledger: LedgerEntry[];
  closedDays: ClosedDayRecord[];
  auditLogs: EngineAuditEntry[];
  /** Owner setting (display/pricing suggestion only): wholesale rate is this many basis points below shop rate. */
  wholesaleDiscountBp?: number;
}

export function createEmptyFactoryState(): FactoryState {
  return {
    companyName: 'LOM',
    companyPhone: '+92 300 0000000',
    companyAddress: 'Faisalabad Textile Zone',
    packagingMaterials: ['Ribbon', 'Shopper bag', 'Cloth bag', 'Outer bag'],
    sequences: { PUR: 0, ISS: 0, RCV: 0, JOB: 0, SAL: 0, PAY: 0, EXP: 0, ROL: 0 },
    parties: [],
    lots: [],
    rolls: [],
    challans: [],
    stageDocs: [],
    sales: [],
    paymentsExpenses: [],
    ledger: [],
    closedDays: [],
    auditLogs: [],
  };
}

export function allocateSerial(state: FactoryState, prefix: DocPrefix): string {
  state.sequences[prefix] += 1;
  return `${prefix}-${String(state.sequences[prefix]).padStart(4, '0')}`;
}

function assertNotClosedDay(state: FactoryState, date: string, role: 'admin' | 'employee', reason?: string) {
  const isClosed = state.closedDays.some((d) => d.date === date);
  if (!isClosed) return;
  if (role !== 'admin') {
    throw new Error('This business day is closed. Only Admin can post backdated entries with a reason.');
  }
  if (!reason || !reason.trim()) {
    throw new Error('Admin must provide a written reason to modify a closed business day.');
  }
}

function appendAudit(
  state: FactoryState,
  entry: Omit<EngineAuditEntry, 'id' | 'createdAt'>,
) {
  state.auditLogs.unshift({
    ...entry,
    id: state.auditLogs.length + 1,
    createdAt: new Date().toISOString(),
  });
}

function postDoubleEntry(
  state: FactoryState,
  date: string,
  serialNo: string,
  description: string,
  debitAccount: string,
  creditAccount: string,
  amountPaisa: number,
) {
  if (amountPaisa <= 0) return;
  state.ledger.push(
    {
      id: state.ledger.length + 1,
      accountKey: debitAccount,
      date,
      serialNo,
      description,
      debitPaisa: amountPaisa,
      creditPaisa: 0,
      status: 'active',
    },
    {
      id: state.ledger.length + 2,
      accountKey: creditAccount,
      date,
      serialNo,
      description,
      debitPaisa: 0,
      creditPaisa: amountPaisa,
      status: 'active',
    },
  );
}

export function purchaseClothOrYarn(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    lotCode: string;
    fabricName: string;
    supplierId: string;
    materialType: 'grey_cloth' | 'yarn';
    quantity: number; // cm if grey_cloth, grams if yarn
    ratePerUnitPaisa: number; // per meter (100cm) or per kg (1000g)
    paidPaisa?: number;
    paymentMethod?: 'cash' | 'bank';
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): { purSerial: string; rollCode: string; lotId: string; rollId: string; totalCostPaisa: number } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  if (params.quantity <= 0) throw new Error('Purchase quantity must be positive');

  const divisor = params.materialType === 'grey_cloth' ? 100 : 1000;
  const totalCostPaisa = Math.round((params.quantity * params.ratePerUnitPaisa) / divisor);

  const purSerial = allocateSerial(state, 'PUR');
  const rollCode = allocateSerial(state, 'ROL');
  const lotId = `lot-${Date.now()}-${state.lots.length + 1}`;
  const rollId = `roll-${Date.now()}-${state.rolls.length + 1}`;

  state.lots.push({
    id: lotId,
    lotCode: params.lotCode,
    fabricName: params.fabricName,
    supplierId: params.supplierId,
    totalCostPaisa,
    status: 'active',
  });

  state.rolls.push({
    id: rollId,
    rollCode,
    lotId,
    stage: params.materialType === 'grey_cloth' ? 'grey_cloth' : 'knitting',
    location: 'Factory Store',
    partyId: null,
    metersCm: params.materialType === 'grey_cloth' ? params.quantity : 0,
    yarnGrams: params.materialType === 'yarn' ? params.quantity : 0,
    suitsCount: 0,
    costPaisa: totalCostPaisa,
    isRemnant: false,
    repeatFault: false,
    sourceDocSerial: purSerial,
    history: [`${purSerial}: Purchased ${params.materialType === 'grey_cloth' ? `${params.quantity / 100}m` : `${params.quantity / 1000}kg`}`],
  });

  state.stageDocs.push({
    id: `doc-${purSerial}`,
    serialNo: purSerial,
    docType: 'PUR',
    stage: 'grey_cloth',
    lotId,
    rollId,
    partyId: params.supplierId,
    inputQty: 0,
    outputQty: params.quantity,
    wasteQty: 0,
    barhotiCm: 0,
    costPaisa: totalCostPaisa,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  postDoubleEntry(
    state,
    params.date,
    purSerial,
    `Purchase ${params.lotCode} (${params.fabricName})`,
    'inventory',
    `party:${params.supplierId}`,
    totalCostPaisa,
  );

  if (params.paidPaisa && params.paidPaisa > 0) {
    const paySerial = allocateSerial(state, 'PAY');
    const acct = params.paymentMethod ?? 'cash';
    postDoubleEntry(
      state,
      params.date,
      paySerial,
      `Payment for ${purSerial}`,
      `party:${params.supplierId}`,
      acct,
      params.paidPaisa,
    );
  }

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'purchases',
    recordId: purSerial,
    serialNo: purSerial,
    reason: params.closedDayReason ?? `Purchased ${params.lotCode}`,
    afterData: { lot: params.lotCode, cost: `Rs ${(totalCostPaisa / 100).toLocaleString()}` },
  });

  return { purSerial, rollCode, lotId, rollId, totalCostPaisa };
}

export function issueToDyeing(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    rollId: string;
    dyerId: string;
    metersCm: number;
    ratePerMeterPaisa: number;
    chargeBasis: 'sent' | 'received';
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): { issSerial: string; challanId: string } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const roll = state.rolls.find((r) => r.id === params.rollId);
  if (!roll) throw new Error('Roll not found');
  if (params.metersCm <= 0 || params.metersCm > roll.metersCm) {
    throw new Error('Cannot issue beyond available roll stock');
  }

  const issSerial = allocateSerial(state, 'ISS');
  const challanId = `chl-${issSerial}`;
  roll.metersCm -= params.metersCm;
  if (roll.metersCm === 0) {
    roll.stage = 'dyeing';
    roll.partyId = params.dyerId;
    roll.location = 'Outside Dyer';
  }
  roll.history.push(`${issSerial}: Sent ${params.metersCm / 100}m to dyeing`);

  state.challans.push({
    id: challanId,
    issSerial,
    lotId: roll.lotId,
    rollId: roll.id,
    stage: 'dyeing',
    partyId: params.dyerId,
    sentQty: params.metersCm,
    receivedQty: 0,
    wasteQty: 0,
    chargeBasis: params.chargeBasis,
    ratePaisa: params.ratePerMeterPaisa,
    status: 'open',
    issueDate: params.date,
  });

  state.stageDocs.push({
    id: `doc-${issSerial}`,
    serialNo: issSerial,
    docType: 'ISS',
    stage: 'dyeing',
    lotId: roll.lotId,
    rollId: roll.id,
    partyId: params.dyerId,
    inputQty: params.metersCm,
    outputQty: 0,
    wasteQty: 0,
    barhotiCm: 0,
    costPaisa: 0,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'dyeing',
    recordId: issSerial,
    serialNo: issSerial,
    reason: params.closedDayReason ?? `Issued ${params.metersCm / 100}m to dyer`,
    afterData: { sentMeters: `${params.metersCm / 100}m` },
  });

  return { issSerial, challanId };
}

export function receiveFromDyeing(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    challanId: string;
    receivedCm: number;
    repeatFault?: boolean;
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): { rcvSerial: string; dyeingCostPaisa: number } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const challan = state.challans.find((c) => c.id === params.challanId);
  if (!challan || challan.status === 'cancelled') throw new Error('Challan not found');
  const pendingCm = challan.sentQty - challan.receivedQty;
  if (params.receivedCm <= 0 || params.receivedCm > pendingCm) {
    throw new Error('Received meters exceed pending quantity at dyer');
  }

  const roll = state.rolls.find((r) => r.id === challan.rollId)!;
  const lot = state.lots.find((l) => l.id === challan.lotId)!;

  challan.receivedQty += params.receivedCm;
  const wasteCm = challan.sentQty - challan.receivedQty;
  challan.wasteQty = wasteCm;
  challan.status = wasteCm === 0 ? 'closed' : 'partial';

  const billedCm = challan.chargeBasis === 'sent' ? challan.sentQty : params.receivedCm;
  const dyeingCostPaisa = Math.round((billedCm * challan.ratePaisa) / 100);

  roll.metersCm += params.receivedCm;
  roll.stage = 'received_dyeing';
  roll.location = 'Factory Floor';
  roll.partyId = null;
  roll.costPaisa += dyeingCostPaisa;
  if (params.repeatFault) roll.repeatFault = true;
  lot.totalCostPaisa += dyeingCostPaisa;

  const rcvSerial = allocateSerial(state, 'RCV');
  roll.history.push(`${rcvSerial}: Received ${params.receivedCm / 100}m (dyeing Rs ${dyeingCostPaisa / 100})`);

  state.stageDocs.push({
    id: `doc-${rcvSerial}`,
    serialNo: rcvSerial,
    docType: 'RCV',
    stage: 'received_dyeing',
    lotId: lot.id,
    rollId: roll.id,
    partyId: challan.partyId,
    inputQty: challan.sentQty,
    outputQty: params.receivedCm,
    wasteQty: wasteCm,
    barhotiCm: 0,
    costPaisa: dyeingCostPaisa,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  postDoubleEntry(
    state,
    params.date,
    rcvSerial,
    `Dyeing charges for ${lot.lotCode}`,
    'inventory',
    `party:${challan.partyId}`,
    dyeingCostPaisa,
  );

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'dyeing',
    recordId: rcvSerial,
    serialNo: rcvSerial,
    reason: params.closedDayReason ?? `Received ${params.receivedCm / 100}m from dyer`,
    afterData: { received: `${params.receivedCm / 100}m`, cost: `Rs ${dyeingCostPaisa / 100}` },
  });

  return { rcvSerial, dyeingCostPaisa };
}

export function recordPressing(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    rollId: string;
    inputCm: number;
    outputCm: number;
    pressingCostPaisa: number;
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): { jobSerial: string; barhotiCm: number; barhotiPct: number; costPerMeterPaisa: number } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const roll = state.rolls.find((r) => r.id === params.rollId);
  if (!roll) throw new Error('Roll not found');
  if (params.inputCm <= 0 || params.inputCm > roll.metersCm) {
    throw new Error('Input meters exceed available roll meters');
  }
  if (params.outputCm <= 0) throw new Error('Measured output meters must be positive');

  const lot = state.lots.find((l) => l.id === roll.lotId)!;
  const barhotiCm = params.outputCm - params.inputCm;
  const barhotiPct = Number(((barhotiCm / params.inputCm) * 100).toFixed(2));

  roll.metersCm = roll.metersCm - params.inputCm + params.outputCm;
  roll.stage = 'pressing';
  roll.costPaisa += params.pressingCostPaisa;
  lot.totalCostPaisa += params.pressingCostPaisa;

  const costPerMeterPaisa = Math.round((roll.costPaisa * 100) / roll.metersCm);
  const jobSerial = allocateSerial(state, 'JOB');
  roll.history.push(
    `${jobSerial}: Pressed ${params.inputCm / 100}m → ${params.outputCm / 100}m (barhoti ${barhotiCm >= 0 ? '+' : ''}${barhotiCm / 100}m)`,
  );

  state.stageDocs.push({
    id: `doc-${jobSerial}`,
    serialNo: jobSerial,
    docType: 'JOB',
    stage: 'pressing',
    lotId: lot.id,
    rollId: roll.id,
    partyId: null,
    inputQty: params.inputCm,
    outputQty: params.outputCm,
    wasteQty: barhotiCm < 0 ? Math.abs(barhotiCm) : 0,
    barhotiCm,
    costPaisa: params.pressingCostPaisa,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  postDoubleEntry(
    state,
    params.date,
    jobSerial,
    `Pressing & finishing ${lot.lotCode}`,
    'inventory',
    'cash',
    params.pressingCostPaisa,
  );

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'pressing',
    recordId: jobSerial,
    serialNo: jobSerial,
    reason: params.closedDayReason ?? `Pressed ${params.inputCm / 100}m → ${params.outputCm / 100}m`,
    afterData: { barhoti: `${barhotiCm / 100}m (${barhotiPct}%)`, costPerMeter: `Rs ${costPerMeterPaisa / 100}` },
  });

  return { jobSerial, barhotiCm, barhotiPct, costPerMeterPaisa };
}

export function recordCuttingAndStitching(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    rollId: string;
    cutCm: number;
    cmPerSuit: number;
    suitsCount: number;
    leftoverDisposition: 'remnant' | 'waste';
    stitchingCostPerSuitPaisa: number;
    stitcherId?: string | null;
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): { jobSerial: string; suitsRollId: string; remnantRollId: string | null; unitSuitCostPaisa: number } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const roll = state.rolls.find((r) => r.id === params.rollId);
  if (!roll) throw new Error('Roll not found');
  if (params.cutCm <= 0 || params.cutCm > roll.metersCm) {
    throw new Error('Cut meters exceed available roll stock');
  }
  const usedBySuitsCm = params.suitsCount * params.cmPerSuit;
  if (usedBySuitsCm > params.cutCm) {
    throw new Error('Suits × meters/suit cannot exceed cut meters');
  }

  const lot = state.lots.find((l) => l.id === roll.lotId)!;
  const leftoverCm = params.cutCm - usedBySuitsCm;

  // Proportional cloth cost split based on pressed cost per meter
  const cutClothCostPaisa = Math.round((roll.costPaisa * params.cutCm) / roll.metersCm);
  const remnantCostPaisa =
    params.leftoverDisposition === 'remnant' && leftoverCm > 0
      ? Math.round((cutClothCostPaisa * leftoverCm) / params.cutCm)
      : 0;
  const suitsClothCostPaisa = cutClothCostPaisa - remnantCostPaisa;

  const totalStitchingPaisa = params.suitsCount * params.stitchingCostPerSuitPaisa;
  const suitsTotalCostPaisa = suitsClothCostPaisa + totalStitchingPaisa;
  const unitSuitCostPaisa = Math.round(suitsTotalCostPaisa / params.suitsCount);

  // Reduce original roll (uncut portion stays as Open Cloth at pressed cost/m)
  roll.metersCm -= params.cutCm;
  roll.costPaisa -= cutClothCostPaisa;
  if (roll.metersCm > 0) {
    roll.stage = 'ready_sold';
    roll.location = 'Open Cloth Stock';
  }
  lot.totalCostPaisa += totalStitchingPaisa;

  const jobSerial = allocateSerial(state, 'JOB');
  const suitsRollCode = allocateSerial(state, 'ROL');
  const suitsRollId = `roll-suits-${Date.now()}-${state.rolls.length + 1}`;

  state.rolls.push({
    id: suitsRollId,
    rollCode: suitsRollCode,
    lotId: lot.id,
    stage: 'cutting',
    location: 'Ready Suits Store',
    partyId: params.stitcherId ?? null,
    metersCm: 0,
    yarnGrams: 0,
    suitsCount: params.suitsCount,
    costPaisa: suitsTotalCostPaisa,
    isRemnant: false,
    repeatFault: false,
    sourceDocSerial: jobSerial,
    history: [`${jobSerial}: Cut & stitched ${params.suitsCount} suits @ ${params.cmPerSuit / 100}m/suit`],
  });

  let remnantRollId: string | null = null;
  if (leftoverCm > 0 && params.leftoverDisposition === 'remnant') {
    const remCode = allocateSerial(state, 'ROL');
    remnantRollId = `roll-rem-${Date.now()}-${state.rolls.length + 1}`;
    state.rolls.push({
      id: remnantRollId,
      rollCode: remCode,
      lotId: lot.id,
      stage: 'ready_sold',
      location: 'Remnants Rack',
      partyId: null,
      metersCm: leftoverCm,
      yarnGrams: 0,
      suitsCount: 0,
      costPaisa: remnantCostPaisa,
      isRemnant: true,
      repeatFault: false,
      sourceDocSerial: jobSerial,
      history: [`${jobSerial}: Kept ${leftoverCm / 100}m remnant`],
    });
  }

  state.stageDocs.push({
    id: `doc-${jobSerial}`,
    serialNo: jobSerial,
    docType: 'JOB',
    stage: 'cutting',
    lotId: lot.id,
    rollId: suitsRollId,
    partyId: params.stitcherId ?? null,
    inputQty: params.cutCm,
    outputQty: params.suitsCount,
    wasteQty: params.leftoverDisposition === 'waste' ? leftoverCm : 0,
    barhotiCm: 0,
    costPaisa: totalStitchingPaisa,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  postDoubleEntry(
    state,
    params.date,
    jobSerial,
    `Stitching ${params.suitsCount} suits (${lot.lotCode})`,
    'inventory',
    params.stitcherId ? `party:${params.stitcherId}` : 'cash',
    totalStitchingPaisa,
  );

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'cutting',
    recordId: jobSerial,
    serialNo: jobSerial,
    reason: params.closedDayReason ?? `Produced ${params.suitsCount} suits`,
    afterData: { suits: params.suitsCount, unitCost: `Rs ${unitSuitCostPaisa / 100}` },
  });

  return { jobSerial, suitsRollId, remnantRollId, unitSuitCostPaisa };
}

export function recordPackaging(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    suitsRollId: string;
    suitsCount: number;
    materialCostPerSuitPaisa: number;
    materialsLabel: string;
    date: string;
    closedDayReason?: string;
  },
): { jobSerial: string; totalPackagingPaisa: number; unitSuitCostPaisa: number } {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const roll = state.rolls.find((r) => r.id === params.suitsRollId);
  if (!roll || roll.suitsCount < params.suitsCount) {
    throw new Error('Insufficient suits available for packaging');
  }

  const lot = state.lots.find((l) => l.id === roll.lotId)!;
  const totalPackagingPaisa = params.suitsCount * params.materialCostPerSuitPaisa;

  roll.costPaisa += totalPackagingPaisa;
  roll.stage = 'packaging';
  lot.totalCostPaisa += totalPackagingPaisa;
  const unitSuitCostPaisa = Math.round(roll.costPaisa / roll.suitsCount);

  const jobSerial = allocateSerial(state, 'JOB');
  roll.history.push(`${jobSerial}: Packaged ${params.suitsCount} suits (${params.materialsLabel})`);

  state.stageDocs.push({
    id: `doc-${jobSerial}`,
    serialNo: jobSerial,
    docType: 'JOB',
    stage: 'packaging',
    lotId: lot.id,
    rollId: roll.id,
    partyId: null,
    inputQty: params.suitsCount,
    outputQty: params.suitsCount,
    wasteQty: 0,
    barhotiCm: 0,
    costPaisa: totalPackagingPaisa,
    date: params.date,
    notes: params.materialsLabel,
    status: 'active',
  });

  postDoubleEntry(
    state,
    params.date,
    jobSerial,
    `Packaging materials (${params.materialsLabel})`,
    'inventory',
    'cash',
    totalPackagingPaisa,
  );

  return { jobSerial, totalPackagingPaisa, unitSuitCostPaisa };
}

export function recordSale(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    channel: 'shop' | 'wholesale';
    partyId: string;
    rollId: string;
    quantity: number; // suits or cm
    unitRatePaisa: number;
    discountPaisa?: number;
    paidPaisa: number;
    paymentMethod: 'cash' | 'bank' | 'credit';
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): {
  salSerial: string;
  totalPaisa: number;
  cogsPaisa: number;
  profitPaisa: number;
  marginPct: number;
  markupPct: number;
  isBelowCost: boolean;
} {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  const roll = state.rolls.find((r) => r.id === params.rollId);
  if (!roll) throw new Error('Stock item not found');
  if (params.quantity <= 0) throw new Error('Quantity must be positive');

  const isSuit = roll.suitsCount > 0;
  const itemKind = isSuit ? 'suit' : roll.isRemnant ? 'remnant' : 'open_cloth';

  if (isSuit) {
    if (params.quantity > roll.suitsCount) throw new Error('Cannot sell beyond available suits in stock');
  } else {
    if (params.quantity > roll.metersCm) throw new Error('Cannot sell beyond available meters in stock');
  }

  const availableQty = isSuit ? roll.suitsCount : roll.metersCm;
  const unitCostPaisa = isSuit
    ? Math.round(roll.costPaisa / availableQty)
    : Math.round((roll.costPaisa * 100) / availableQty);

  const cogsPaisa = isSuit
    ? Math.round((roll.costPaisa * params.quantity) / availableQty)
    : Math.round((roll.costPaisa * params.quantity) / availableQty);

  const grossSalePaisa = isSuit
    ? params.quantity * params.unitRatePaisa
    : Math.round((params.quantity * params.unitRatePaisa) / 100);

  const discountPaisa = params.discountPaisa ?? 0;
  const totalPaisa = Math.max(0, grossSalePaisa - discountPaisa);
  const profitPaisa = totalPaisa - cogsPaisa;
  const marginPct = totalPaisa > 0 ? Number(((profitPaisa / totalPaisa) * 100).toFixed(2)) : 0;
  const markupPct = cogsPaisa > 0 ? Number(((profitPaisa / cogsPaisa) * 100).toFixed(2)) : 0;
  const isBelowCost = totalPaisa < cogsPaisa;

  if (isSuit) {
    roll.suitsCount -= params.quantity;
  } else {
    roll.metersCm -= params.quantity;
  }
  roll.costPaisa = Math.max(0, roll.costPaisa - cogsPaisa);
  if ((isSuit && roll.suitsCount === 0) || (!isSuit && roll.metersCm === 0)) {
    roll.stage = 'ready_sold';
  }

  const salSerial = allocateSerial(state, 'SAL');
  roll.history.push(`${salSerial}: Sold ${isSuit ? `${params.quantity} suits` : `${params.quantity / 100}m`} (${params.channel})`);

  state.sales.push({
    id: `sale-${salSerial}`,
    serialNo: salSerial,
    channel: params.channel,
    partyId: params.partyId,
    lotId: roll.lotId,
    rollId: roll.id,
    itemKind,
    quantity: params.quantity,
    unitRatePaisa: params.unitRatePaisa,
    unitCostPaisa,
    discountPaisa,
    totalPaisa,
    paidPaisa: params.paidPaisa,
    paymentMethod: params.paymentMethod,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  // Double-entry: Customer Receivable vs Sales Revenue + Cash/Bank Receipt + COGS vs Inventory
  postDoubleEntry(
    state,
    params.date,
    salSerial,
    `Sale ${salSerial} (${params.channel})`,
    `party:${params.partyId}`,
    'sales',
    totalPaisa,
  );
  if (params.paidPaisa > 0 && params.paymentMethod !== 'credit') {
    postDoubleEntry(
      state,
      params.date,
      salSerial,
      `Payment received on ${salSerial}`,
      params.paymentMethod,
      `party:${params.partyId}`,
      params.paidPaisa,
    );
  }
  postDoubleEntry(
    state,
    params.date,
    salSerial,
    `Cost of goods sold ${salSerial}`,
    'cogs',
    'inventory',
    cogsPaisa,
  );

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: 'sales',
    recordId: salSerial,
    serialNo: salSerial,
    reason: params.closedDayReason ?? `${params.channel} sale`,
    afterData: { total: `Rs ${totalPaisa / 100}`, channel: params.channel },
  });

  return { salSerial, totalPaisa, cogsPaisa, profitPaisa, marginPct, markupPct, isBelowCost };
}

export function cancelSaleDocument(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    serialNo: string;
    reason: string;
  },
): void {
  const sale = state.sales.find((s) => s.serialNo === params.serialNo);
  if (!sale) throw new Error('Sale not found');
  if (sale.status === 'cancelled') throw new Error('Sale already cancelled');
  assertNotClosedDay(state, sale.date, params.role, params.reason);
  if (!params.reason.trim()) throw new Error('Cancellation reason is required');

  const roll = state.rolls.find((r) => r.id === sale.rollId);
  if (roll) {
    if (sale.itemKind === 'suit') {
      roll.suitsCount += sale.quantity;
    } else {
      roll.metersCm += sale.quantity;
    }
    const restoredCogs =
      sale.itemKind === 'suit'
        ? sale.unitCostPaisa * sale.quantity
        : Math.round((sale.unitCostPaisa * sale.quantity) / 100);
    roll.costPaisa += restoredCogs;
    roll.history.push(`${sale.serialNo}: Cancelled (${params.reason})`);
  }

  sale.status = 'cancelled';
  sale.cancelReason = params.reason;

  // Mark ledger entries for this serial as cancelled so balances reverse cleanly
  for (const le of state.ledger) {
    if (le.serialNo === sale.serialNo) {
      le.status = 'cancelled';
    }
  }

  appendAudit(state, {
    actorName: params.actorName,
    action: 'cancelled',
    tableName: 'sales',
    recordId: sale.serialNo,
    serialNo: sale.serialNo,
    reason: params.reason,
    beforeData: { total: `Rs ${sale.totalPaisa / 100}`, status: 'Active' },
    afterData: { total: `Rs ${sale.totalPaisa / 100}`, status: 'Cancelled' },
  });
}

export function cancelPurchaseDocument(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    serialNo: string;
    reason: string;
  },
): void {
  const doc = state.stageDocs.find((d) => d.serialNo === params.serialNo && d.docType === 'PUR');
  if (!doc) throw new Error('Purchase document not found');
  if (doc.status === 'cancelled') throw new Error('Already cancelled');
  assertNotClosedDay(state, doc.date, params.role, params.reason);
  if (!params.reason.trim()) throw new Error('Cancellation reason is required');

  // Downstream lock: block if any challan, stage job, or sale exists for this lot/roll
  const hasDownstreamStage = state.stageDocs.some(
    (d) => d.lotId === doc.lotId && d.serialNo !== doc.serialNo && d.status === 'active',
  );
  const hasDownstreamSale = state.sales.some((s) => s.lotId === doc.lotId && s.status === 'active');
  if (hasDownstreamStage || hasDownstreamSale) {
    throw new Error('Cannot cancel: downstream stock or sale already exists. Cancel downstream document first.');
  }

  doc.status = 'cancelled';
  doc.cancelReason = params.reason;
  const lot = state.lots.find((l) => l.id === doc.lotId);
  if (lot) lot.status = 'cancelled';
  const roll = state.rolls.find((r) => r.id === doc.rollId);
  if (roll) {
    roll.metersCm = 0;
    roll.yarnGrams = 0;
    roll.costPaisa = 0;
  }

  for (const le of state.ledger) {
    if (le.serialNo === doc.serialNo) le.status = 'cancelled';
  }

  appendAudit(state, {
    actorName: params.actorName,
    action: 'cancelled',
    tableName: 'purchases',
    recordId: doc.serialNo,
    serialNo: doc.serialNo,
    reason: params.reason,
    beforeData: { status: 'Active' },
    afterData: { status: 'Cancelled' },
  });
}

export function recordPaymentOrExpense(
  state: FactoryState,
  params: {
    actorName: string;
    role: 'admin' | 'employee';
    docType: 'PAY' | 'EXP';
    direction: 'in' | 'out';
    accountType: 'cash' | 'bank';
    partyId?: string | null;
    lotId?: string | null;
    category: string;
    amountPaisa: number;
    date: string;
    notes?: string;
    closedDayReason?: string;
  },
): string {
  assertNotClosedDay(state, params.date, params.role, params.closedDayReason);
  if (params.amountPaisa <= 0) throw new Error('Amount must be positive');

  const serialNo = allocateSerial(state, params.docType);
  state.paymentsExpenses.push({
    id: `pe-${serialNo}`,
    serialNo,
    docType: params.docType,
    direction: params.direction,
    accountType: params.accountType,
    partyId: params.partyId ?? null,
    lotId: params.lotId ?? null,
    category: params.category,
    amountPaisa: params.amountPaisa,
    date: params.date,
    notes: params.notes ?? '',
    status: 'active',
  });

  if (params.docType === 'PAY') {
    const contra = params.partyId ? `party:${params.partyId}` : 'capital';
    if (params.direction === 'in') {
      postDoubleEntry(state, params.date, serialNo, params.notes || 'Payment received', params.accountType, contra, params.amountPaisa);
    } else {
      postDoubleEntry(state, params.date, serialNo, params.notes || 'Payment paid', contra, params.accountType, params.amountPaisa);
    }
  } else {
    postDoubleEntry(
      state,
      params.date,
      serialNo,
      `${params.category}${params.notes ? ` · ${params.notes}` : ''}`,
      params.lotId ? 'inventory' : 'expenses',
      params.accountType,
      params.amountPaisa,
    );
    if (params.lotId) {
      const lot = state.lots.find((l) => l.id === params.lotId);
      if (lot) lot.totalCostPaisa += params.amountPaisa;
    }
  }

  appendAudit(state, {
    actorName: params.actorName,
    action: 'added',
    tableName: params.docType === 'PAY' ? 'payments' : 'expenses',
    recordId: serialNo,
    serialNo,
    reason: params.closedDayReason ?? params.category,
    afterData: { amount: `Rs ${params.amountPaisa / 100}`, account: params.accountType },
  });

  return serialNo;
}

export function getAccountBalancePaisa(state: FactoryState, accountKey: string): number {
  let bal = 0;
  for (const le of state.ledger) {
    if (le.status === 'active' && le.accountKey === accountKey) {
      bal += le.debitPaisa - le.creditPaisa;
    }
  }
  return bal;
}

export function verifyLedgerBalances(state: FactoryState): { totalDebits: number; totalCredits: number; balanced: boolean } {
  let totalDebits = 0;
  let totalCredits = 0;
  for (const le of state.ledger) {
    if (le.status === 'active') {
      totalDebits += le.debitPaisa;
      totalCredits += le.creditPaisa;
    }
  }
  return { totalDebits, totalCredits, balanced: totalDebits === totalCredits };
}

export function closeBusinessDay(
  state: FactoryState,
  params: { date: string; closedBy: string },
): ClosedDayRecord {
  if (state.closedDays.some((d) => d.date === params.date)) {
    throw new Error('Day is already closed');
  }
  const closingCashPaisa = getAccountBalancePaisa(state, 'cash');
  const closingBankPaisa = getAccountBalancePaisa(state, 'bank');
  const record: ClosedDayRecord = {
    date: params.date,
    closedBy: params.closedBy,
    openingCashPaisa: 0,
    closingCashPaisa,
    openingBankPaisa: 0,
    closingBankPaisa,
  };
  state.closedDays.push(record);
  return record;
}
