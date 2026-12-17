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
} from './factoryEngine';

/** Made-up shop data for the demo button and the tests. Every name and number here is invented. */
export function createSeededFactoryState(): FactoryState {
  // Same "today" as the dashboard, so the sample sales show up as today's
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
  const s = createEmptyFactoryState();

  s.parties.push(
    { id: 'sup-grey', name: 'Sample Grey Mills', partyType: 'supplier', phone: '0300-0000000', city: 'Faisalabad' },
    { id: 'sup-yarn', name: 'Sample Yarn Traders', partyType: 'supplier', phone: '0300-0000000', city: 'Faisalabad' },
    { id: 'dyer-1', name: 'Sample Dyeing Unit', partyType: 'dyer', phone: '0300-0000000', city: 'Faisalabad' },
    { id: 'knit-1', name: 'Sample Knitting Unit', partyType: 'knitter', phone: '0300-0000000', city: 'Faisalabad' },
    { id: 'stitch-1', name: 'Sample Stitching Unit', partyType: 'stitcher', phone: '0300-0000000', city: 'Lahore' },
    { id: 'ws-lahore', name: 'Sample Wholesaler Lahore', partyType: 'wholesaler', phone: '0300-0000000', city: 'Lahore' },
    { id: 'ws-multan', name: 'Sample Wholesaler Multan', partyType: 'wholesaler', phone: '0300-0000000', city: 'Multan' },
    { id: 'shop-walkin', name: 'Walk-in Shop Counter', partyType: 'shop_customer', phone: '—', city: 'Faisalabad' },
  );

  // Opening cash & bank capital
  recordPaymentOrExpense(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    docType: 'PAY',
    direction: 'in',
    accountType: 'cash',
    partyId: null,
    category: 'Opening Cash Balance',
    amountPaisa: 8_150_000,
    date: yesterday,
    notes: 'Opening drawer cash',
  });
  recordPaymentOrExpense(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    docType: 'PAY',
    direction: 'in',
    accountType: 'bank',
    partyId: null,
    category: 'Opening Bank Balance',
    amountPaisa: 21_000_000,
    date: yesterday,
    notes: 'Bank balance',
  });

  // LOT-039: Complete Section 3 cycle (250 suits sold)
  const pur39 = purchaseClothOrYarn(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    lotCode: 'LOT-039',
    fabricName: 'Swiss Lawn 90x70',
    supplierId: 'sup-grey',
    materialType: 'grey_cloth',
    quantity: 100_000,
    ratePerUnitPaisa: 20_000,
    paidPaisa: 20_000_000,
    paymentMethod: 'bank',
    date: yesterday,
  });
  const iss39 = issueToDyeing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur39.rollId,
    dyerId: 'dyer-1',
    metersCm: 100_000,
    ratePerMeterPaisa: 5_000,
    chargeBasis: 'sent',
    date: yesterday,
  });
  receiveFromDyeing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    challanId: iss39.challanId,
    receivedCm: 90_000,
    date: yesterday,
  });
  recordPressing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur39.rollId,
    inputCm: 90_000,
    outputCm: 100_000,
    pressingCostPaisa: 500_000,
    date: yesterday,
  });
  const cut39 = recordCuttingAndStitching(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur39.rollId,
    cutCm: 100_000,
    cmPerSuit: 400,
    suitsCount: 250,
    leftoverDisposition: 'waste',
    stitchingCostPerSuitPaisa: 30_000,
    stitcherId: 'stitch-1',
    date: yesterday,
  });
  recordPackaging(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    suitsRollId: cut39.suitsRollId,
    suitsCount: 250,
    materialCostPerSuitPaisa: 4_000,
    materialsLabel: 'Ribbon + Shopper',
    date: today,
  });
  recordSale(s, {
    actorName: 'Demo Cashier',
    role: 'employee',
    channel: 'wholesale',
    partyId: 'ws-lahore',
    rollId: cut39.suitsRollId,
    quantity: 200,
    unitRatePaisa: 160_000,
    paidPaisa: 27_000_000, // Rs 50,000 due receivable
    paymentMethod: 'bank',
    date: today,
  });
  recordSale(s, {
    actorName: 'Demo Cashier',
    role: 'employee',
    channel: 'shop',
    partyId: 'shop-walkin',
    rollId: cut39.suitsRollId,
    quantity: 50,
    unitRatePaisa: 190_000,
    paidPaisa: 9_500_000,
    paymentMethod: 'cash',
    date: today,
  });

  // LOT-040: Partial dyeing pending at Sample Dyeing Unit with repeat fault
  const pur40 = purchaseClothOrYarn(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    lotCode: 'LOT-040',
    fabricName: 'Cotton Karandi',
    supplierId: 'sup-grey',
    materialType: 'grey_cloth',
    quantity: 120_000, // 1,200 m
    ratePerUnitPaisa: 22_000,
    date: today,
  });
  const iss40 = issueToDyeing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur40.rollId,
    dyerId: 'dyer-1',
    metersCm: 120_000,
    ratePerMeterPaisa: 5_500,
    chargeBasis: 'received',
    date: today,
  });
  receiveFromDyeing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    challanId: iss40.challanId,
    receivedCm: 80_000, // 400 m still pending
    repeatFault: true,
    date: today,
    notes: '2nd shade repeat fault noted',
  });

  // LOT-041: Pressed with +100m barhoti, split 400m Open Cloth + 600m CP (150 suits)
  const pur41 = purchaseClothOrYarn(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    lotCode: 'LOT-041',
    fabricName: 'Nylon Cotton',
    supplierId: 'sup-grey',
    materialType: 'grey_cloth',
    quantity: 90_000, // 900 m
    ratePerUnitPaisa: 21_000,
    date: today,
  });
  recordPressing(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur41.rollId,
    inputCm: 90_000,
    outputCm: 100_000, // +100 m barhoti
    pressingCostPaisa: 500_000,
    date: today,
  });
  recordCuttingAndStitching(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    rollId: pur41.rollId,
    cutCm: 60_000, // 600 m CP, 400 m stays Open Cloth
    cmPerSuit: 400,
    suitsCount: 150,
    leftoverDisposition: 'remnant',
    stitchingCostPerSuitPaisa: 30_000,
    stitcherId: 'stitch-1',
    date: today,
  });

  // LOT-042: Sample Yarn in Knitting
  purchaseClothOrYarn(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    lotCode: 'LOT-042',
    fabricName: 'Combed Cotton Yarn 40/1',
    supplierId: 'sup-yarn',
    materialType: 'yarn',
    quantity: 250_000, // 250 kg
    ratePerUnitPaisa: 95_000, // Rs 950/kg
    paidPaisa: 23_750_000, // Paid in full so Sample Yarn Traders starts at Rs 0
    paymentMethod: 'bank',
    date: today,
  });

  // Sample factory overhead expense so Expenses & Khata reflect real activity
  recordPaymentOrExpense(s, {
    actorName: 'Demo Owner',
    role: 'admin',
    docType: 'EXP',
    direction: 'out',
    accountType: 'cash',
    lotId: null,
    category: 'Electricity',
    amountPaisa: 1_500_000, // Rs 15,000
    date: today,
    notes: 'Factory electricity bill',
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
