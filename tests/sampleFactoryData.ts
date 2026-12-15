import {
  createEmptyFactoryState,
  issueToDyeing,
  purchaseClothOrYarn,
  receiveFromDyeing,
  recordCuttingAndStitching,
  recordPackaging,
  recordPaymentOrExpense,
  recordPressing,
  recordSale,
  type FactoryState,
} from '../src/lib/factoryEngine';

export function createSeededFactoryState(): FactoryState {
  const s = createEmptyFactoryState();

  s.parties.push(
    { id: 'sup-alkaram', name: 'Al-Karam Grey Mills', partyType: 'supplier', phone: '0300-8451120', city: 'Faisalabad' },
    { id: 'sup-chenab', name: 'Chenab Yarn Traders', partyType: 'supplier', phone: '0321-7650091', city: 'Faisalabad' },
    { id: 'dyer-bismillah', name: 'Bismillah Dyeing', partyType: 'dyer', phone: '0301-4429910', city: 'Faisalabad' },
    { id: 'knit-sadiq', name: 'Sadiq Knitting Unit', partyType: 'knitter', phone: '0333-6612098', city: 'Faisalabad' },
    { id: 'stitch-tariq', name: 'Tariq Stitching Unit', partyType: 'stitcher', phone: '0345-8812340', city: 'Lahore' },
    { id: 'ws-alfatah', name: 'Al-Fatah Cloth House', partyType: 'wholesaler', phone: '0322-4109988', city: 'Lahore' },
    { id: 'ws-sadaf', name: 'Sadaf Fabrics Wholesale', partyType: 'wholesaler', phone: '0302-9910452', city: 'Multan' },
    { id: 'shop-walkin', name: 'Walk-in Shop Counter', partyType: 'shop_customer', phone: '—', city: 'Faisalabad' },
  );

  // Opening cash & bank capital
  recordPaymentOrExpense(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    docType: 'PAY',
    direction: 'in',
    accountType: 'cash',
    partyId: null,
    category: 'Opening Cash Balance',
    amountPaisa: 8_150_000,
    date: '2026-12-10',
    notes: 'Opening drawer cash',
  });
  recordPaymentOrExpense(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    docType: 'PAY',
    direction: 'in',
    accountType: 'bank',
    partyId: null,
    category: 'Opening Bank Balance',
    amountPaisa: 21_000_000,
    date: '2026-12-10',
    notes: 'Meezan Bank IBFT balance',
  });

  // LOT-039: Complete Section 3 cycle (250 suits sold)
  const pur39 = purchaseClothOrYarn(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    lotCode: 'LOT-039',
    fabricName: 'Swiss Lawn 90x70',
    supplierId: 'sup-alkaram',
    materialType: 'grey_cloth',
    quantity: 100_000,
    ratePerUnitPaisa: 20_000,
    paidPaisa: 20_000_000,
    paymentMethod: 'bank',
    date: '2026-12-10',
  });
  const iss39 = issueToDyeing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur39.rollId,
    dyerId: 'dyer-bismillah',
    metersCm: 100_000,
    ratePerMeterPaisa: 5_000,
    chargeBasis: 'sent',
    date: '2026-12-10',
  });
  receiveFromDyeing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    challanId: iss39.challanId,
    receivedCm: 90_000,
    date: '2026-12-10',
  });
  recordPressing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur39.rollId,
    inputCm: 90_000,
    outputCm: 100_000,
    pressingCostPaisa: 500_000,
    date: '2026-12-10',
  });
  const cut39 = recordCuttingAndStitching(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur39.rollId,
    cutCm: 100_000,
    cmPerSuit: 400,
    suitsCount: 250,
    leftoverDisposition: 'waste',
    stitchingCostPerSuitPaisa: 30_000,
    stitcherId: 'stitch-tariq',
    date: '2026-12-10',
  });
  recordPackaging(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    suitsRollId: cut39.suitsRollId,
    suitsCount: 250,
    materialCostPerSuitPaisa: 4_000,
    materialsLabel: 'Ribbon + Shopper',
    date: '2026-12-11',
  });
  recordSale(s, {
    actorName: 'Tariq Mahmood',
    role: 'employee',
    channel: 'wholesale',
    partyId: 'ws-alfatah',
    rollId: cut39.suitsRollId,
    quantity: 200,
    unitRatePaisa: 160_000,
    paidPaisa: 27_000_000, // Rs 50,000 due receivable
    paymentMethod: 'bank',
    date: '2026-12-11',
  });
  recordSale(s, {
    actorName: 'Tariq Mahmood',
    role: 'employee',
    channel: 'shop',
    partyId: 'shop-walkin',
    rollId: cut39.suitsRollId,
    quantity: 50,
    unitRatePaisa: 190_000,
    paidPaisa: 9_500_000,
    paymentMethod: 'cash',
    date: '2026-12-11',
  });

  // LOT-040: Partial dyeing pending at Bismillah Dyeing with repeat fault
  const pur40 = purchaseClothOrYarn(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    lotCode: 'LOT-040',
    fabricName: 'Cotton Karandi',
    supplierId: 'sup-alkaram',
    materialType: 'grey_cloth',
    quantity: 120_000, // 1,200 m
    ratePerUnitPaisa: 22_000,
    date: '2026-12-11',
  });
  const iss40 = issueToDyeing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur40.rollId,
    dyerId: 'dyer-bismillah',
    metersCm: 120_000,
    ratePerMeterPaisa: 5_500,
    chargeBasis: 'received',
    date: '2026-12-11',
  });
  receiveFromDyeing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    challanId: iss40.challanId,
    receivedCm: 80_000, // 400 m still pending
    repeatFault: true,
    date: '2026-12-11',
    notes: '2nd shade repeat fault noted',
  });

  // LOT-041: Pressed with +100m barhoti, split 400m Open Cloth + 600m CP (150 suits)
  const pur41 = purchaseClothOrYarn(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    lotCode: 'LOT-041',
    fabricName: 'Nylon Cotton',
    supplierId: 'sup-alkaram',
    materialType: 'grey_cloth',
    quantity: 90_000, // 900 m
    ratePerUnitPaisa: 21_000,
    date: '2026-12-11',
  });
  recordPressing(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur41.rollId,
    inputCm: 90_000,
    outputCm: 100_000, // +100 m barhoti
    pressingCostPaisa: 500_000,
    date: '2026-12-11',
  });
  recordCuttingAndStitching(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    rollId: pur41.rollId,
    cutCm: 60_000, // 600 m CP, 400 m stays Open Cloth
    cmPerSuit: 400,
    suitsCount: 150,
    leftoverDisposition: 'remnant',
    stitchingCostPerSuitPaisa: 30_000,
    stitcherId: 'stitch-tariq',
    date: '2026-12-11',
  });

  // LOT-042: Sample Yarn in Knitting
  purchaseClothOrYarn(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    lotCode: 'LOT-042',
    fabricName: 'Combed Cotton Yarn 40/1',
    supplierId: 'sup-chenab',
    materialType: 'yarn',
    quantity: 250_000, // 250 kg
    ratePerUnitPaisa: 95_000, // Rs 950/kg
    paidPaisa: 23_750_000, // Paid in full so Chenab Yarn Traders starts at Rs 0
    paymentMethod: 'bank',
    date: '2026-12-11',
  });

  // Sample factory overhead expense so Expenses & Khata reflect real activity
  recordPaymentOrExpense(s, {
    actorName: 'Hamza Noor',
    role: 'admin',
    docType: 'EXP',
    direction: 'out',
    accountType: 'cash',
    lotId: null,
    category: 'Electricity',
    amountPaisa: 1_500_000, // Rs 15,000
    date: '2026-12-11',
    notes: 'WAPDA factory meter bill',
  });

  // Demo shade codes so the dashboard shows each lot's real colour
  const demoShades: Record<string, [string, string]> = {
    'LOT-039': ['EA-F639', '#2f6f5e'],
    'LOT-040': ['EA-6986', '#8a2d3b'],
    'LOT-041': ['EA-1204', '#c9b48a'],
    'LOT-042': ['EA-3018', '#5b6d82'],
  };
  for (const lot of s.lots) {
    const shade = demoShades[lot.lotCode];
    if (shade) [lot.colorCode, lot.colorHex] = shade;
  }

  return s;
}
