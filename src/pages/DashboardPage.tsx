import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
  X,
} from 'lucide-react';
import { useState } from 'react';
import { LomLogo } from '../components/brand/LomLogo';
import { SolviqxCredit } from '../components/brand/SolviqxCredit';
import type { PreviewUser } from '../components/layout/Sidebar';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { GlassSurface } from '../components/ui/GlassSurface';
import { MetalWalletStack } from '../components/ui/MetalWalletStack';
import { SquircleButton } from '../components/ui/SquircleButton';
import { StatCard } from '../components/ui/StatCard';
import type { PageId } from '../config/navigation';
import { getAccountBalancePaisa } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { useI18n } from '../i18n';
import { formatBasisPoints, formatMeters, formatRs, formatRsAmountOnly } from '../lib/format';
import { FADE_QUICK, SPRING_FAST } from '../lib/motion';

interface DashboardPageProps {
  user: PreviewUser;
  onNavigate: (page: PageId) => void;
}

const BOARD_ROWS = [
  {
    lotCode: 'LOT-041 · Fine Nylon',
    party: 'In-House Press · CP Split',
    detail: '1,000 m -> +100 m barhoti · 400 m open + 600 m CP',
    stageLabelKey: 'stagePressing' as const,
    stageColor: 'var(--stage-pressing)',
    stageOffsetPct: 48,
    pillWidthPct: 42,
    tagType: 'barhoti' as const,
    tagText: '400m + 150 suits',
  },
  {
    lotCode: 'LOT-040 · Nylon Blend',
    party: 'Bismillah Dyeing',
    detail: '1,200 m sent -> 500 m pending · repeat #2 shade variation',
    stageLabelKey: 'stageDyeing' as const,
    stageColor: 'var(--stage-dyeing)',
    stageOffsetPct: 24,
    pillWidthPct: 44,
    tagType: 'repeat_fault' as const,
    tagText: '500 m pending',
  },
  {
    lotCode: 'LOT-039 · Cotton Suiting',
    party: 'Master Tariq Stitching',
    detail: '900 m pressed to 1,000 m (+11.11% barhoti) · 250 suits sold',
    stageLabelKey: 'stageReadySold' as const,
    stageColor: 'var(--stage-ready)',
    stageOffsetPct: 60,
    pillWidthPct: 38,
    tagType: 'ready' as const,
    tagText: '250 suits · Sold',
  },
];

const RECENT_INVOICES = [
  {
    id: 'sal-2',
    serial: 'SAL-00002',
    customer: 'Sheikh Imran & Sons',
    channel: 'wholesaler' as const,
    summary: '200 suits · LOT-039 Cotton Classic',
    netTotalPaisa: 32_000_000,
    paidPaisa: 27_000_000,
    duePaisa: 5_000_000,
    status: 'part_paid' as const,
  },
  {
    id: 'sal-1',
    serial: 'SAL-00001',
    customer: 'Retail Counter',
    channel: 'shop' as const,
    summary: '50 suits · LOT-039 Cotton Classic',
    netTotalPaisa: 9_500_000,
    paidPaisa: 9_500_000,
    duePaisa: 0,
    status: 'paid' as const,
  },
];

export function DashboardPage({ user, onNavigate }: DashboardPageProps) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const { state } = useFactoryStore();
  const [receiptOpen, setReceiptOpen] = useState(false);

  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;
  const canSeeLedgers = user.role === 'admin' || user.flags.can_see_ledgers;

  const activeSales = state.sales.filter((s) => s.status === 'active');
  const todaySalesPaisa = activeSales.reduce((acc, s) => acc + s.totalPaisa, 0);
  const totalCogsPaisa = activeSales.reduce(
    (acc, s) => acc + (s.itemKind === 'suit' ? s.unitCostPaisa * s.quantity : Math.round((s.unitCostPaisa * s.quantity) / 100)),
    0,
  );
  const profitPaisa = todaySalesPaisa - totalCogsPaisa;
  const marginBp = todaySalesPaisa > 0 ? Math.round((profitPaisa / todaySalesPaisa) * 10000) : 0;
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
              {t('dashboardEyebrow')}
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
              onClick={() => setReceiptOpen(true)}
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
          valueColor="var(--stage-dyeing)"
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
          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            LOT-039 · LOT-040 · LOT-041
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {BOARD_ROWS.map((row) => (
            <div
              key={row.lotCode}
              className="sq-16"
              style={{
                padding: '12px',
                background: 'var(--bg-subtle)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
                alignItems: 'center',
                overflow: 'hidden',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="sq-4" style={{ width: '8px', height: '8px', background: row.stageColor }} />
                  <strong dir="ltr" style={{ fontSize: '13.5px' }}>{row.lotCode}</strong>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>· {row.party}</span>
                </div>
                <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-body)', marginTop: '4px' }}>
                  {row.detail}
                </div>
              </div>

              {/* Timeline track advancing along reading direction (mirrored in RTL) */}
              <div style={{ position: 'relative', height: '38px', background: 'var(--bg-card)', border: '1px solid var(--border-default)' }} className="sq-12">
                <motion.div
                  initial={reduced ? false : { scaleX: 0.7, opacity: 0.5 }}
                  animate={{ scaleX: 1, opacity: 1 }}
                  transition={SPRING_FAST}
                  className="sq-8"
                  style={{
                    position: 'absolute',
                    top: '4px',
                    bottom: '4px',
                    insetInlineStart: `${row.stageOffsetPct}%`,
                    width: `${row.pillWidthPct}%`,
                    background: row.stageColor,
                    color: 'var(--text-on-dark)',
                    padding: '0 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    outline: row.tagType === 'repeat_fault' ? '2px solid var(--accent-orange)' : 'none',
                    outlineOffset: '1px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {row.tagType === 'repeat_fault' ? <AlertTriangle size={12} /> : null}
                    <span>{row.tagType === 'repeat_fault' ? t('repeatFaultTag') : t(row.stageLabelKey)}</span>
                  </span>
                  <span className="ltr-numerals" style={{ opacity: 0.9, fontSize: '10.5px', whiteSpace: 'nowrap' }}>
                    {row.tagText}
                  </span>
                </motion.div>
              </div>
            </div>
          ))}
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
              {RECENT_INVOICES.map((inv) => {
                const isPaid = inv.status === 'paid';
                return (
                  <tr key={inv.id}>
                    <td>
                      <strong className="ltr-numerals">{inv.serial}</strong>
                    </td>
                    <td style={{ fontWeight: 600 }}>{inv.customer}</td>
                    <td>{inv.channel === 'shop' ? t('channelShop') : t('channelWholesale')}</td>
                    <td style={{ color: 'var(--text-body)' }}><span dir="ltr">{inv.summary}</span></td>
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
                        <span>{isPaid ? t('statusPaid') : t('statusPartPaid')}</span>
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
          {RECENT_INVOICES.map((inv) => {
            const isPaid = inv.status === 'paid';
            return (
              <div
                key={inv.id}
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
                    {isPaid ? t('statusPaid') : t('statusPartPaid')}
                  </span>
                </div>
                <div style={{ fontWeight: 700 }}>{inv.customer}</div>
                <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{inv.summary}</div>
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

      {/* Liquid Glass Receipt Preview Modal (Paper Invoice B&W Print + Stamp Animation + SOLVIQX Footer) */}
      <AnimatePresence>
        {receiptOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE_QUICK}
            onClick={() => setReceiptOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--modal-dim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              zIndex: 80,
            }}
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={SPRING_FAST}
              onClick={(e) => e.stopPropagation()}
              style={{ width: '100%', maxWidth: '520px' }}
            >
              <GlassSurface radius={32} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
                  <strong className="font-display">{t('printA4Btn')}</strong>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <SquircleButton variant="primary" size="sm" radius={12} onClick={() => window.print()}>
                      <Printer size={13} />
                      <span>{t('printA4Btn')}</span>
                    </SquircleButton>
                    <button
                      type="button"
                      onClick={() => setReceiptOpen(false)}
                      aria-label="Close print preview"
                      className="sq-12"
                      style={{
                        width: '32px',
                        height: '32px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-default)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {/* Crisp Black-and-White Friendly Paper Invoice */}
                <div className="solid-card sq-16" style={{ padding: '20px', background: '#FFFFFF', color: '#161614' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-default)', paddingBottom: '12px' }}>
                    <div>
                      <LomLogo variant="print" height={24} />
                      <div style={{ fontSize: '12px', fontWeight: 700, marginTop: '6px' }}>
                        LOM · {t('appTagline')}
                      </div>
                    </div>
                    <div style={{ textAlign: lang === 'ur' ? 'left' : 'right' }}>
                      <div className="ltr-numerals" style={{ fontSize: '14px', fontWeight: 700 }}>SAL-00001</div>
                      <div className="ltr-numerals" style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>11 Dec 2026</div>
                    </div>
                  </div>

                  <div style={{ margin: '14px 0', display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span><strong>{t('colPartyCustomer')}:</strong> Retail Counter</span>
                    <span><strong>{t('colChannel')}:</strong> {t('channelShop')}</span>
                  </div>

                  <table className="lom-table" style={{ marginBottom: '14px' }}>
                    <thead>
                      <tr>
                        <th>{t('fieldItem')}</th>
                        <th>{t('fieldQtySuits')}</th>
                        <th>{t('fieldRate')}</th>
                        <th>{t('colNetTotal')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><span dir="ltr">LOT-039 Cotton Classic 3-Piece</span></td>
                        <td><span className="ltr-numerals">50</span></td>
                        <td><span className="ltr-numerals">Rs 1,900</span></td>
                        <td><span className="ltr-numerals"><strong>Rs 95,000</strong></span></td>
                      </tr>
                    </tbody>
                  </table>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                    {/* Animated Stamp Landing */}
                    <motion.div
                      initial={reduced ? false : { scale: 1.5, rotate: -14, opacity: 0 }}
                      animate={{ scale: 1, rotate: -6, opacity: 1 }}
                      transition={SPRING_FAST}
                      className="sq-8"
                      style={{
                        border: '2px solid var(--status-success)',
                        color: 'var(--status-success)',
                        padding: '4px 12px',
                        fontSize: '12px',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      {t('statusPaid')} · 11 DEC 2026
                    </motion.div>

                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{t('colNetTotal')}</div>
                      <div className="ltr-numerals font-display" style={{ fontSize: '20px', fontWeight: 700 }}>
                        Rs 95,000
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '16px', paddingTop: '10px', borderTop: '1px solid var(--border-default)', display: 'flex', justifyContent: 'center' }}>
                    <SolviqxCredit variant="print" align="center" />
                  </div>
                </div>
              </GlassSurface>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
