import {
  AlertTriangle,
  Barcode,
  Boxes,
  CheckCircle2,
  Clock,
  Droplets,
  PackageCheck,
  Plus,
  Printer,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { SignedInUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { saleStamp, saleToPrintDoc } from '../components/print/saleDoc';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { MetalWalletStack } from '../components/ui/MetalWalletStack';
import { SquircleButton } from '../components/ui/SquircleButton';
import { LotSwatch } from '../components/ui/LotColor';
import { StatCard } from '../components/ui/StatCard';
import type { PageId } from '../config/navigation';
import { STAGES } from '../config/stages';
import { STAGE_LABEL, STAMP_LABEL } from '../i18n/labels';
import { getAccountBalancePaisa } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { useI18n } from '../i18n';
import { formatBasisPoints, formatMeters, formatRs, formatRsAmountOnly } from '../lib/format';

interface DashboardPageProps {
  user: SignedInUser;
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({ user, onNavigate }: DashboardPageProps) {
  const { t, lang } = useI18n();
  const { state } = useFactoryStore();
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;
  const canSeeLedgers = user.role === 'admin' || user.flags.can_see_ledgers;

  const activeSales = state.sales.filter((s) => s.status === 'active');
  // Same UTC date the forms stamp on every entry
  const today = new Date().toISOString().slice(0, 10);
  const todaySalesPaisa = activeSales.filter((s) => s.date === today).reduce((acc, s) => acc + s.totalPaisa, 0);
  const monthSales = activeSales.filter((s) => s.date.startsWith(today.slice(0, 7)));
  const monthSalesPaisa = monthSales.reduce((acc, s) => acc + s.totalPaisa, 0);
  const totalCogsPaisa = monthSales.reduce(
    (acc, s) => acc + (s.itemKind === 'suit' ? s.unitCostPaisa * s.quantity : Math.round((s.unitCostPaisa * s.quantity) / 100)),
    0,
  );
  const profitPaisa = monthSalesPaisa - totalCogsPaisa;
  const marginBp = monthSalesPaisa > 0 ? Math.round((profitPaisa / monthSalesPaisa) * 10000) : 0;
  const markupBp = totalCogsPaisa > 0 ? Math.round((profitPaisa / totalCogsPaisa) * 10000) : 0;

  const cashPaisa = getAccountBalancePaisa(state, 'cash');
  const bankPaisa = getAccountBalancePaisa(state, 'bank');
  const partyBalances = state.parties.map((p) => getAccountBalancePaisa(state, `party:${p.id}`));
  const receivablePaisa = partyBalances.filter((b) => b > 0).reduce((a, b) => a + b, 0);
  const payablePaisa = partyBalances.filter((b) => b < 0).reduce((a, b) => a + Math.abs(b), 0);

  const clothAtStagesCm = state.rolls.reduce((acc, r) => acc + r.metersCm, 0);
  const pendingDyersCm = state.challans
    .filter((c) => c.stage === 'dyeing' && (c.status === 'open' || c.status === 'partial'))
    .reduce((acc, c) => acc + (c.sentQty - c.receivedQty), 0);
  const suitsReadyCount = state.rolls.reduce((acc, r) => acc + r.suitsCount, 0);

  const activeLots = state.lots.filter((l) => l.status !== 'cancelled');
  const recentSales = [...state.sales].reverse().slice(0, 5);
  const latestSale = recentSales.find((sale) => sale.status === 'active') ?? recentSales[0];

  // One row per lot for the board snapshot: where it is now and what it holds, from live records
  const lotRows = [...activeLots].reverse().slice(0, 4).map((lot) => {
    const rolls = state.rolls.filter((r) => r.lotId === lot.id);
    const clothCm = rolls.reduce((a, r) => a + r.metersCm, 0);
    const suits = rolls.reduce((a, r) => a + r.suitsCount, 0);
    const openDyeing = state.challans.filter(
      (c) => c.lotId === lot.id && c.stage === 'dyeing' && (c.status === 'open' || c.status === 'partial'),
    );
    const atDyerCm = openDyeing.reduce((a, c) => a + (c.sentQty - c.receivedQty), 0);
    const dyerName = state.parties.find((p) => p.id === openDyeing[openDyeing.length - 1]?.partyId)?.name ?? '';
    const barhotiCm = state.stageDocs
      .filter((d) => d.lotId === lot.id && d.stage === 'pressing' && d.status === 'active')
      .reduce((a, d) => a + d.barhotiCm, 0);
    const stockIdx = rolls
      .filter((r) => r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0)
      .map((r) => STAGES.findIndex((st) => st.id === r.stage));
    if (atDyerCm > 0) stockIdx.push(STAGES.findIndex((st) => st.id === 'dyeing'));
    const soldOut = stockIdx.length === 0;
    const stageIdx = soldOut ? STAGES.length - 1 : Math.max(...stockIdx);
    return {
      lot,
      supplier: state.parties.find((p) => p.id === lot.supplierId)?.name ?? '',
      clothCm,
      suits,
      atDyerCm,
      dyerName,
      barhotiCm,
      repeatFault: rolls.some((r) => r.repeatFault),
      soldOut,
      stageIdx,
    };
  });

  const invoiceView = (sale: (typeof state.sales)[number]) => {
    const lot = state.lots.find((l) => l.id === sale.lotId);
    const qty = sale.itemKind === 'suit' ? t('unitSuits', { n: sale.quantity }) : formatMeters(sale.quantity);
    return {
      serial: sale.serialNo,
      customer: state.parties.find((p) => p.id === sale.partyId)?.name ?? '—',
      summary: [qty, lot?.lotCode, lot?.fabricName].filter(Boolean).join(' · '),
      netTotalPaisa: sale.totalPaisa,
      duePaisa: sale.status === 'cancelled' ? 0 : Math.max(0, sale.totalPaisa - sale.paidPaisa),
      stamp: saleStamp(sale),
    };
  };

  const stageMeters = (stageId: string) =>
    state.rolls.filter((r) => r.stage === stageId).reduce((acc, r) => acc + r.metersCm, 0);

  const stageStrip = [
    { key: 'stageGreyCloth' as const, valueCm: stageMeters('grey_cloth'), color: 'var(--stage-grey-cloth)' },
    { key: 'stageKnitting' as const, valueCm: stageMeters('knitting'), color: 'var(--stage-knitting)' },
    { key: 'stageDyeing' as const, valueCm: pendingDyersCm, color: 'var(--stage-dyeing)' },
    { key: 'stageReceivedDyeing' as const, valueCm: stageMeters('received_dyeing'), color: 'var(--stage-received-dyeing)' },
    { key: 'stagePressing' as const, valueCm: stageMeters('pressing'), color: 'var(--stage-pressing)' },
    { key: 'stageCutting' as const, valueCm: stageMeters('cutting'), color: 'var(--stage-cutting)' },
    { key: 'stagePackaging' as const, valueCm: stageMeters('packaging'), color: 'var(--stage-packaging)' },
    { key: 'stageReadySold' as const, valueCm: stageMeters('ready_sold'), color: 'var(--stage-ready)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Row: Sales Hero + Stacked Metal Credit-Card Wallet */}
      <div className="dashboard-hero-grid">
        {/* Hero Card (24px outer, 24px padding) */}
        <div
          className="solid-card sq-24"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
              {t(state.closedDays.some((d) => d.date === today) ? 'dashboardDayClosed' : 'dashboardDayOpen', {
                date: new Date().toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }),
              })}
            </div>
            <h1 className="font-display" style={{ margin: 0, fontSize: '22px', color: 'var(--text-strong)' }}>
              {t('dashboardGreeting')} {user.full_name}
            </h1>
          </div>

          <div>
            <div
              className="amount-display"
              style={{
                fontSize: 'clamp(32px, 4.6vw, 66px)',
                lineHeight: 1.05,
                fontWeight: 300,
                color: 'var(--text-strong)',
              }}
            >
              <span style={{ fontSize: 'clamp(16px, 1.8vw, 24px)', color: 'var(--text-muted)', marginInlineEnd: '8px' }}>Rs</span>
              <AnimatedNumber value={todaySalesPaisa} formatter={formatRsAmountOnly} />
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {t('todaySalesLabel')}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <SquircleButton variant="primary" radius={12} onClick={() => onNavigate('sales')}>
              <Plus size={14} />
              <span>{t('openSaleAction')}</span>
            </SquircleButton>

            <SquircleButton
              variant="glass"
              radius={12}
              onClick={() => (latestSale ? setPrintDoc(saleToPrintDoc(latestSale, state, t)) : undefined)}
              disabled={!latestSale}
              data-testid="dashboard-print-receipt-btn"
            >
              <Printer size={14} />
              <span>{t('printInvoiceAction')}</span>
            </SquircleButton>

            <span
              className="sq-12"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                background: 'var(--bg-subtle)',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--text-body)',
              }}
            >
              <Barcode size={14} />
              <span>{t('barcodeReadyHint')}</span>
            </span>
          </div>
        </div>

        {/* Stacked 3 Metal Cards */}
        <MetalWalletStack
          receivablePaisa={receivablePaisa}
          bankPaisa={bankPaisa}
          cashPaisa={cashPaisa}
          canSeeLedgers={canSeeLedgers}
          onOpenLedgers={() => onNavigate('ledgers')}
        />
      </div>

      {/* Stat Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '12px',
        }}
      >
        <StatCard
          title={t('statPayableTitle')}
          value={canSeeLedgers ? <AnimatedNumber value={payablePaisa} formatter={formatRs} /> : '—'}
          subtitle={t('statPayableSub')}
          icon={<Wallet size={16} />}
          toneBg="var(--status-warn-bg)"
          toneColor="var(--status-warn)"
          onClick={() => (canSeeLedgers ? onNavigate('ledgers') : undefined)}
        />

        <StatCard
          title={t('statClothStockTitle')}
          value={<AnimatedNumber value={clothAtStagesCm} formatter={formatMeters} />}
          subtitle={t('statClothStockSub')}
          icon={<Boxes size={16} />}
          toneBg="var(--bg-subtle)"
          toneColor="var(--brand-green)"
          onClick={() => onNavigate('stock')}
        />

        <StatCard
          title={t('statPendingDyersTitle')}
          value={<AnimatedNumber value={pendingDyersCm} formatter={formatMeters} />}
          subtitle={t('statPendingDyersSub')}
          icon={<Droplets size={16} />}
          toneBg="var(--status-info-bg)"
          toneColor="var(--status-info)"
          valueColor="var(--status-info)"
          onClick={() => onNavigate('dyeing')}
        />

        {canSeeCost ? (
          <StatCard
            title={t('statProfitMonthTitle')}
            value={<AnimatedNumber value={profitPaisa} formatter={formatRs} />}
            subtitle={`${t('fieldMarginPct')} ${formatBasisPoints(marginBp)} · ${t('fieldMarkupPct')} ${formatBasisPoints(markupBp)}`}
            icon={<TrendingUp size={16} />}
            toneBg="var(--status-success-bg)"
            toneColor="var(--status-success)"
            valueColor="var(--status-success)"
            onClick={() => onNavigate('costing')}
          />
        ) : (
          <StatCard
            title={t('statSuitsReadyTitle')}
            value={<AnimatedNumber value={suitsReadyCount} formatter={(n) => `${n}`} />}
            subtitle={t('statSuitsReadySub')}
            icon={<PackageCheck size={16} />}
            toneBg="var(--status-success-bg)"
            toneColor="var(--status-success)"
            onClick={() => onNavigate('stock')}
          />
        )}
      </div>

      {/* Cloth by Production Stage Strip */}
      <div className="solid-card sq-24" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: '15px' }}>
            {t('stageBreakdownTitle')}
          </h2>
          <span className="ltr-numerals" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            {activeLots.map((l) => l.lotCode).join(' · ')}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
          {stageStrip.map((st) => (
            <div
              key={st.key}
              className="sq-12"
              style={{
                padding: '10px 12px',
                background: 'var(--bg-subtle)',
                borderInlineStart: `4px solid ${st.color}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)' }}>
                {t(st.key)}
              </span>
              <span className="ltr-numerals font-display" style={{ fontSize: '15px', fontWeight: 600 }}>
                {formatMeters(st.valueCm)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Pitwall-style Production Board Snapshot */}
      <div className="solid-card sq-24" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: '15.5px' }}>{t('boardSnapshotTitle')}</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {t('boardSnapshotSub')}
            </div>
          </div>
          <SquircleButton variant="glass" size="sm" radius={12} onClick={() => onNavigate('production_board')}>
            {t('openFullBoardBtn')}
          </SquircleButton>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {lotRows.map((row) => {
            const stage = STAGES[row.stageIdx];
            return (
              <div key={row.lot.id} className="sq-16 lom-lot-row">
                <div className="lom-lot-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    {row.lot.colorHex ? (
                      <span className="lom-lot-shade">
                        <LotSwatch lot={row.lot} size={28} />
                        <span className="ltr-numerals">{row.lot.colorCode}</span>
                      </span>
                    ) : null}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong className="ltr-numerals" style={{ fontSize: '14px' }}>{row.lot.lotCode}</strong>
                        <span style={{ fontSize: '13px', color: 'var(--text-body)' }}>{row.lot.fabricName}</span>
                      </div>
                      {row.supplier ? <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{row.supplier}</div> : null}
                    </div>
                  </div>
                </div>

                {/* Where the lot is, in one plain sentence */}
                <div className="lom-lot-where">
                  <span className="sq-4" style={{ width: '10px', height: '10px', background: stage.color, flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    {row.soldOut
                      ? t('snapshotSoldOut', { lot: row.lot.lotCode })
                      : t('snapshotAt', { lot: row.lot.lotCode, stage: t(STAGE_LABEL[stage.id]) })}
                    {!row.soldOut && row.atDyerCm > 0 && row.dyerName ? ` · ${t('snapshotWith', { party: row.dyerName })}` : ''}
                  </span>
                </div>

                {row.repeatFault ? (
                  <div className="lom-lot-fault sq-8" role="note">
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>{t('snapshotFault')}</span>
                  </div>
                ) : null}

                <div className="lom-lot-facts">
                  {row.clothCm > 0 ? <Fact label={t('snapshotCloth')} value={formatMeters(row.clothCm)} /> : null}
                  {row.suits > 0 ? <Fact label={t('fieldSuits')} value={String(row.suits)} /> : null}
                  {row.atDyerCm > 0 ? <Fact label={t('snapshotAtDyer')} value={formatMeters(row.atDyerCm)} /> : null}
                  {row.barhotiCm !== 0 ? (
                    <Fact label={t('barhotiGainLabel')} value={`${row.barhotiCm > 0 ? '+' : '-'}${formatMeters(Math.abs(row.barhotiCm))}`} />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Invoices — Solid White Table (Desktop) + Card View (Mobile) */}
      <div className="solid-card sq-24" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: '15.5px' }}>{t('recentSalesTitle')}</h2>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>{t('recentSalesSub')}</div>
          </div>
          <SquircleButton variant="glass" size="sm" radius={12} onClick={() => onNavigate('sales')}>
            {t('navSales')}
          </SquircleButton>
        </div>

        {/* Desktop Solid Table */}
        <div className="desktop-cards-only lom-table-wrap sq-12">
          <table className="lom-table">
            <thead>
              <tr>
                <th>{t('colSerial')}</th>
                <th>{t('colPartyCustomer')}</th>
                <th>{t('colChannel')}</th>
                <th>{t('colItemsSummary')}</th>
                <th>{t('colNetTotal')}</th>
                <th>{t('colBalanceDue')}</th>
                <th>{t('colStatus')}</th>
              </tr>
            </thead>
            <tbody>
              {recentSales.map((sale) => {
                const inv = invoiceView(sale);
                const isPaid = inv.stamp === 'PAID';
                return (
                  <tr key={sale.id}>
                    <td>
                      <strong className="ltr-numerals">{inv.serial}</strong>
                    </td>
                    <td style={{ fontWeight: 600 }}>{inv.customer}</td>
                    <td>{sale.channel === 'shop' ? t('channelShop') : t('channelWholesale')}</td>
                    <td style={{ color: 'var(--text-body)' }}><span className="ltr-numerals">{inv.summary}</span></td>
                    <td style={{ fontWeight: 700 }}><span className="ltr-numerals">{formatRs(inv.netTotalPaisa)}</span></td>
                    <td style={{ color: inv.duePaisa > 0 ? 'var(--accent-rust)' : 'var(--text-muted)', fontWeight: inv.duePaisa > 0 ? 700 : 500 }}>
                      <span className="ltr-numerals">{formatRs(inv.duePaisa)}</span>
                    </td>
                    <td>
                      <span
                        className="sq-8"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 8px',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          background: isPaid ? 'var(--status-success-bg)' : 'var(--status-warn-bg)',
                          color: isPaid ? 'var(--status-success)' : 'var(--status-warn)',
                        }}
                      >
                        {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                        <span>{t(STAMP_LABEL[inv.stamp])}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card Fallback */}
        <div className="mobile-cards-only" style={{ flexDirection: 'column', gap: '8px' }}>
          {recentSales.map((sale) => {
            const inv = invoiceView(sale);
            const isPaid = inv.stamp === 'PAID';
            return (
              <div
                key={sale.id}
                className="sq-12"
                style={{ padding: '12px', border: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', gap: '6px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong className="ltr-numerals">{inv.serial}</strong>
                  <span
                    className="sq-8"
                    style={{
                      padding: '2px 8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      background: isPaid ? 'var(--status-success-bg)' : 'var(--status-warn-bg)',
                      color: isPaid ? 'var(--status-success)' : 'var(--status-warn)',
                    }}
                  >
                    {t(STAMP_LABEL[inv.stamp])}
                  </span>
                </div>
                <div style={{ fontWeight: 700 }}>{inv.customer}</div>
                <div className="ltr-numerals" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{inv.summary}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '4px', fontSize: '13px', fontWeight: 700 }}>
                  <span className="ltr-numerals">{formatRs(inv.netTotalPaisa)}</span>
                  <span className="ltr-numerals" style={{ color: inv.duePaisa > 0 ? 'var(--accent-rust)' : 'var(--text-muted)' }}>
                    {formatRs(inv.duePaisa)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} initialMode="thermal" />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <span className="sq-8 lom-fact">
      <span style={{ color: 'var(--text-muted)' }}>{label}</span>
      <strong className="ltr-numerals">{value}</strong>
    </span>
  );
}
