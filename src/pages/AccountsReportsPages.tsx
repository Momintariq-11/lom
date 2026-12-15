import { Check, Download, Lock, Printer, Receipt } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SignedInUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import {
  Banner,
  Card,
  DataTable,
  Field,
  FormHint,
  Num,
  Page,
  PageHeader,
  Row,
  SaveBar,
  Segmented,
  TabPanel,
  type BannerMsg,
} from '../components/ui/PageKit';
import { LotSwatch } from '../components/ui/LotColor';
import { SquircleButton } from '../components/ui/SquircleButton';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { useI18n } from '../i18n';
import { ACCOUNT_LABEL, CHANNEL_LABEL, LOT_STATUS_LABEL, STAGE_LABEL } from '../i18n/labels';
import { getAccountBalancePaisa, verifyLedgerBalances } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';
import { paisaToInput, tidyNumberInput, useAutoField, wholesaleBp } from '../lib/smartDefaults';
import { applyTheme, getStoredTheme, type Theme } from '../lib/theme';

export function LedgersPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const [accountKey, setAccountKey] = useState<string>('cash');
  const [payAcct, setPayAcct] = useState<'cash' | 'bank'>('cash');
  const [bankTxnId, setBankTxnId] = useState('');
  const party = useAutoField(state.parties[0]?.id ?? '', (v) => state.parties.some((p) => p.id === v));
  const partyId = party.value;
  // Picking a party fills in what is owed: they owe us -> money in, we owe them -> money out
  const partyBalPaisa = partyId ? getAccountBalancePaisa(state, `party:${partyId}`) : 0;
  const directionField = useAutoField(partyBalPaisa < 0 ? 'out' : 'in');
  const direction: 'in' | 'out' = directionField.value === 'out' ? 'out' : 'in';
  const amount = useAutoField(partyBalPaisa !== 0 ? paisaToInput(Math.abs(partyBalPaisa)) : '');
  const amountRs = amount.value;
  const [notes, setNotes] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [msg, setMsg] = useState<BannerMsg>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const rows = state.ledger.filter(
    (l) =>
      l.status === 'active' &&
      l.accountKey === accountKey &&
      (!fromDate || l.date >= fromDate) &&
      (!toDate || l.date <= toDate),
  );
  let running = 0;
  const rowsWithBalance = rows.map((r) => {
    running += r.debitPaisa - r.creditPaisa;
    return { ...r, runningBalancePaisa: running };
  });
  // Newest entries appear at the top by default, older entries move down
  const displayRows = [...rowsWithBalance].reverse();
  const totalExpensesPaisa = getAccountBalancePaisa(state, 'expenses');

  const receivables = state.parties
    .map((p) => ({ party: p, bal: getAccountBalancePaisa(state, `party:${p.id}`) }))
    .filter((x) => x.bal > 0);
  const payables = state.parties
    .map((p) => ({ party: p, bal: getAccountBalancePaisa(state, `party:${p.id}`) }))
    .filter((x) => x.bal < 0);

  const accountName =
    accountKey === 'cash'
      ? t('acctCash')
      : accountKey === 'bank'
        ? t('acctBank')
        : accountKey === 'expenses'
          ? t('navExpenses')
          : (state.parties.find((p) => `party:${p.id}` === accountKey)?.name ?? accountKey);

  const handlePayment = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      await mutate((draft) => {
        serial = actions.recordPaymentOrExpense(draft, {
          actorName: user.full_name,
          role: user.role,
          docType: 'PAY',
          direction,
          accountType: payAcct,
          partyId,
          category: direction === 'in' ? 'Receipt' : 'Payment',
          amountPaisa: Math.round(Number(amountRs) * 100),
          date: new Date().toISOString().slice(0, 10),
          // Bank / Raast transfers keep their transaction ID in the entry's notes
          notes: [payAcct === 'bank' && bankTxnId.trim() ? `TID ${bankTxnId.trim()}` : '', notes.trim()].filter(Boolean).join(' · '),
        });
      });
      setNotes('');
      setBankTxnId('');
      amount.reset();
      directionField.reset();
      setMsg({ tone: 'ok', text: t('msgPaymentPosted', { serial }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleCloseDay = async () => {
    setMsg(null);
    const today = new Date().toISOString().slice(0, 10);
    try {
      await mutate((draft) => {
        actions.closeBusinessDay(draft, { date: today, closedBy: user.full_name });
      });
      setMsg({ tone: 'ok', text: t('msgDayClosed', { date: today }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleExportCsv = () => {
    // CSV headers stay English so Excel / accountant tools read the columns predictably
    const rangeLabel = fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Today'}` : 'All dates';
    const meta = `LOM Statement,${accountName},${rangeLabel},Closing Balance: Rs ${running / 100}\n`;
    const header = 'Date,Serial,Description,Debit(Rs),Credit(Rs),Balance(Rs)\n';
    const body = displayRows
      .map((r) => `${r.date},${r.serialNo},"${r.description}",${r.debitPaisa / 100},${r.creditPaisa / 100},${r.runningBalancePaisa / 100}`)
      .join('\n');
    const blob = new Blob([meta + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lom-statement-${accountKey}-${fromDate || 'all'}-${toDate || 'today'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const balanceCheck = verifyLedgerBalances(state);

  return (
    <Page>
      <PageHeader
        title={t('navLedgers')}
        sub={t(balanceCheck.balanced ? 'ledgerSubBalanced' : 'ledgerSubUnbalanced')}
        actions={
          <>
            <SquircleButton variant="glass" size="sm" radius={12} onClick={handleExportCsv}>
              <Download size={14} />
              <span>{t('exportCsvBtn')}</span>
            </SquircleButton>
            <SquircleButton
              variant="glass"
              size="sm"
              radius={12}
              onClick={() =>
                setPrintDoc({
                  title: t('printLedgerTitle', { account: accountName }),
                  serialNo: `STM-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
                  date: new Date().toISOString().slice(0, 10),
                  partyName: accountName,
                  items: displayRows.map((r) => ({
                    label: `${r.date} · ${r.serialNo} · ${r.description}`,
                    qty: formatRs(r.debitPaisa),
                    rate: formatRs(r.creditPaisa),
                    amount: formatRs(r.runningBalancePaisa),
                  })),
                  totalLabel: t('printClosingBalance'),
                  totalValue: formatRs(running),
                  notes: fromDate || toDate ? `Period: ${fromDate || 'Start'} to ${toDate || 'Today'}` : 'Period: All dates',
                })
              }
            >
              <Printer size={14} />
              <span>{t('printA4Btn')}</span>
            </SquircleButton>
            {user.role === 'admin' ? (
              <SquircleButton variant="primary" size="sm" radius={12} onClick={handleCloseDay}>
                <Lock size={14} />
                <span>{t('dayCloseBtn')}</span>
              </SquircleButton>
            ) : null}
          </>
        }
      />
      <Banner msg={msg} />

      {/* Simple Money In / Money Out form */}
      <Card onSubmit={handlePayment} className="lom-form-grid">
        <h2 className="font-display lom-h2 lom-span-all" style={{ margin: 0 }}>{t('khataFormTitle')}</h2>
        <FormHint text={t('khataAutoHint')} />
        <Field label={t('fieldParty')} auto={party.isAuto}>
          <select required value={partyId} onChange={(e) => { party.set(e.target.value); amount.reset(); directionField.reset(); }} className="lom-input sq-12">
            {state.parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label={t('fieldDirection')} auto={directionField.isAuto}>
          <select value={direction} onChange={(e) => directionField.set(e.target.value)} className="lom-input sq-12">
            <option value="in">{t('moneyInBtn')}</option>
            <option value="out">{t('moneyOutBtn')}</option>
          </select>
        </Field>
        <Field label={t('fieldAccount')}>
          <select value={payAcct} onChange={(e) => setPayAcct(e.target.value as 'cash' | 'bank')} className="lom-input sq-12">
            <option value="cash">{t('acctCash')}</option>
            <option value="bank">{t('acctBank')}</option>
          </select>
        </Field>
        <Field label={t('fieldAmountRs')} auto={amount.isAuto && amountRs !== ''}>
          <input type="number" min="0.01" step="0.01" required value={amountRs} onChange={(e) => amount.set(e.target.value)} className="lom-input sq-12" />
        </Field>
        {payAcct === 'bank' ? (
          <Field label={t('fieldBankTxnId')}>
            <input value={bankTxnId} onChange={(e) => setBankTxnId(e.target.value)} dir="ltr" placeholder="e.g. FT26346ABC12" className="lom-input sq-12" />
          </Field>
        ) : null}
        <Field label={t('fieldNotes')}>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="lom-input sq-12" />
        </Field>
        <SaveBar label={t('partyBalanceHint')} value={formatRs(Math.abs(partyBalPaisa))}>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Check size={16} />
            <span>{t('payPostBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card className="lom-stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <h2 className="font-display lom-h2" style={{ margin: 0 }}>{t('khataStatementTitle')}</h2>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12.5px', fontWeight: 700 }}>
            <span className="sq-8 ltr-numerals" style={{ padding: '4px 10px', background: 'var(--bg-subtle)' }}>
              {t('printClosingBalance')}: {formatRs(running)}
            </span>
            <span className="sq-8 ltr-numerals" style={{ padding: '4px 10px', background: 'var(--status-warn-bg)', color: 'var(--status-warn)' }}>
              {t('navExpenses')}: {formatRs(totalExpensesPaisa)}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', flexWrap: 'wrap', gap: '12px' }}>
          <Field label={t('fieldAccount')}>
            <select value={accountKey} onChange={(e) => setAccountKey(e.target.value)} className="lom-input sq-12" style={{ fontWeight: 700 }}>
              <option value="cash">{t('acctCashDrawer', { bal: formatRs(getAccountBalancePaisa(state, 'cash')) })}</option>
              <option value="bank">{t('acctBankAccounts', { bal: formatRs(getAccountBalancePaisa(state, 'bank')) })}</option>
              <option value="expenses">{t('navExpenses')} ({formatRs(totalExpensesPaisa)})</option>
              {state.parties.map((p) => (
                <option key={p.id} value={`party:${p.id}`}>
                  {p.name} ({formatRs(getAccountBalancePaisa(state, `party:${p.id}`))})
                </option>
              ))}
            </select>
          </Field>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'end', flexWrap: 'wrap' }}>
            <Field label={t('fromDateLabel')}>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="lom-input sq-12" />
            </Field>
            <Field label={t('toDateLabel')}>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="lom-input sq-12" />
            </Field>
            {fromDate || toDate ? (
              <SquircleButton variant="glass" size="sm" radius={8} style={{ minHeight: '40px' }} onClick={() => { setFromDate(''); setToDate(''); }}>
                {t('clearBtn')}
              </SquircleButton>
            ) : null}
          </div>
        </div>

        <DataTable
          head={
            <>
              <th>{t('fieldDate')}</th>
              <th>{t('colSerial')}</th>
              <th>{t('colDescription')}</th>
              <th className="num">{t('ledgerDebit')}</th>
              <th className="num">{t('ledgerCredit')}</th>
              <th className="num">{t('ledgerBalance')}</th>
            </>
          }
        >
          {displayRows.map((r) => (
            <Row key={r.id}>
              <td><Num>{r.date}</Num></td>
              <td><Num strong>{r.serialNo}</Num></td>
              <td>{r.description}</td>
              <td className="num"><Num>{r.debitPaisa > 0 ? formatRs(r.debitPaisa) : '—'}</Num></td>
              <td className="num"><Num>{r.creditPaisa > 0 ? formatRs(r.creditPaisa) : '—'}</Num></td>
              <td className="num"><Num strong>{formatRs(r.runningBalancePaisa)}</Num></td>
            </Row>
          ))}
        </DataTable>
      </Card>

      {/* Receivables & Payables with 1-click partial payment */}
      <div className="lom-split">
        <Card>
          <h2 className="font-display lom-h2" style={{ color: 'var(--status-success)' }}>
            {t('receivablesTitle', { n: receivables.length })}
          </h2>
          {receivables.length === 0 ? (
            <div className="lom-muted">{t('noReceivables')}</div>
          ) : (
            receivables.map(({ party: row, bal }) => (
              <div key={row.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--border-default)', fontSize: '13px' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{row.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}><Num>{formatRs(bal)}</Num></div>
                </div>
                <SquircleButton
                  variant="glass"
                  size="sm"
                  radius={8}
                  onClick={() => {
                    party.set(row.id);
                    amount.reset();
                    directionField.reset();
                    setAccountKey(`party:${row.id}`);
                  }}
                >
                  {t('receiveBtn')}
                </SquircleButton>
              </div>
            ))
          )}
        </Card>

        <Card>
          <h2 className="font-display lom-h2" style={{ color: 'var(--accent-rust)' }}>
            {t('payablesTitle', { n: payables.length })}
          </h2>
          {payables.length === 0 ? (
            <div className="lom-muted">{t('noPayables')}</div>
          ) : (
            payables.map(({ party: row, bal }) => (
              <div key={row.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '8px 0', borderBottom: '1px solid var(--border-default)', fontSize: '13px' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{row.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}><Num>{formatRs(Math.abs(bal))}</Num></div>
                </div>
                <SquircleButton
                  variant="glass"
                  size="sm"
                  radius={8}
                  onClick={() => {
                    party.set(row.id);
                    amount.reset();
                    directionField.reset();
                    setAccountKey(`party:${row.id}`);
                  }}
                >
                  {t('payBtn')}
                </SquircleButton>
              </div>
            ))
          )}
        </Card>
      </div>

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </Page>
  );
}

export function ExpensesPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const [category, setCategory] = useState('Electricity');
  const [lotId, setLotId] = useState('');
  const [acct, setAcct] = useState<'cash' | 'bank'>('cash');
  const [amountRs, setAmountRs] = useState('15000');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const expenses = state.paymentsExpenses.filter((p) => p.docType === 'EXP');
  const nextExpSerial = `EXP-${String(state.sequences.EXP + 1).padStart(4, '0')}`;
  const expensePresets = [
    'Electricity',
    'Shop Petty Cash',
    'Rent',
    'Transport',
    'Worker Wages',
    'Maintenance',
    'Bills & Utilities',
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      await mutate((draft) => {
        serial = actions.recordPaymentOrExpense(draft, {
          actorName: user.full_name,
          role: user.role,
          docType: 'EXP',
          direction: 'out',
          accountType: acct,
          lotId: lotId || null,
          category,
          amountPaisa: Math.round(Number(amountRs) * 100),
          date: new Date().toISOString().slice(0, 10),
          notes,
        });
      });
      setNotes('');
      setMsg({ tone: 'ok', text: t('msgExpenseRecorded', { serial }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navExpenses')} sub={t('expensesSub')} actions={<Receipt size={20} style={{ color: 'var(--brand-green)' }} />} />
      <Banner msg={msg} />

      <Card onSubmit={handleSubmit} className="lom-form-grid">
        <div className="lom-span-all" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {expensePresets.map((preset) => (
              <SquircleButton
                key={preset}
                type="button"
                variant={category === preset ? 'primary' : 'glass'}
                size="sm"
                radius={8}
                onClick={() => setCategory(preset)}
              >
                {preset}
              </SquircleButton>
            ))}
          </div>
          <span className="sq-8 ltr-numerals" style={{ padding: '4px 10px', background: 'var(--bg-subtle)', fontSize: '12px', fontWeight: 700, color: 'var(--text-body)' }}>
            Next Serial: {nextExpSerial}
          </span>
        </div>
        <Field label={t('fieldCategory')}>
          <input value={category} onChange={(e) => setCategory(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldLot')}>
          <select value={lotId} onChange={(e) => setLotId(e.target.value)} className="lom-input sq-12">
            <option value="">{t('expGeneral')}</option>
            {state.lots.map((l) => <option key={l.id} value={l.id}>{t('expAssignLot', { lot: l.lotCode })}</option>)}
          </select>
        </Field>
        <Field label={t('fieldAccount')}>
          <select value={acct} onChange={(e) => setAcct(e.target.value as 'cash' | 'bank')} className="lom-input sq-12">
            <option value="cash">{t('acctCash')}</option>
            <option value="bank">{t('acctBank')}</option>
          </select>
        </Field>
        <Field label={t('fieldAmountRs')}>
          <input type="number" min="0.01" step="0.01" required value={amountRs} onChange={(e) => setAmountRs(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldNotes')}>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="lom-input sq-12" />
        </Field>
        <SaveBar>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Check size={16} />
            <span>{t('expSaveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card>
        <DataTable
          head={
            <>
              <th>{t('colSerial')}</th>
              <th>{t('fieldDate')}</th>
              <th>{t('fieldCategory')}</th>
              <th>{t('fieldAccount')}</th>
              <th className="num">{t('colAmount')}</th>
            </>
          }
        >
          {expenses.map((ex) => (
            <Row key={ex.id}>
              <td><Num strong>{ex.serialNo}</Num></td>
              <td><Num>{ex.date}</Num></td>
              <td>{ex.category}</td>
              <td>{t(ACCOUNT_LABEL[ex.accountType])}</td>
              <td className="num"><Num strong>{formatRs(ex.amountPaisa)}</Num></td>
            </Row>
          ))}
        </DataTable>
      </Card>
    </Page>
  );
}

export function CostingPage() {
  const { t } = useI18n();
  const { state } = useFactoryStore();

  const activeSales = state.sales.filter((s) => s.status === 'active');

  return (
    <Page>
      <PageHeader title={t('navCosting')} sub={t('costingSub')} />

      {/* Lot-by-lot accumulated cost */}
      <Card>
        <h2 className="font-display lom-h2">{t('lotCostTitle')}</h2>
        <DataTable
          head={
            <>
              <th>{t('fieldLot')}</th>
              <th>{t('fieldFabric')}</th>
              <th className="num">{t('colAccumCost')}</th>
              <th className="num">{t('colRemaining')}</th>
              <th className="num">{t('colStatus')}</th>
            </>
          }
        >
          {state.lots.map((lot) => {
            const lotRolls = state.rolls.filter((r) => r.lotId === lot.id);
            const remSuits = lotRolls.reduce((a, r) => a + r.suitsCount, 0);
            const remCm = lotRolls.reduce((a, r) => a + r.metersCm, 0);
            return (
              <Row key={lot.id}>
                <td>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <LotSwatch lot={lot} />
                    <Num strong>{lot.lotCode}</Num>
                  </span>
                </td>
                <td>{lot.fabricName}</td>
                <td className="num"><Num strong>{formatRs(lot.totalCostPaisa)}</Num></td>
                <td className="num">
                  <Num>
                    {remSuits > 0 ? t('unitSuits', { n: remSuits }) : ''}
                    {remSuits > 0 && remCm > 0 ? ' · ' : ''}
                    {remCm > 0 ? formatMeters(remCm) : ''}
                  </Num>
                  {remSuits === 0 && remCm === 0 ? t('soldOut') : ''}
                </td>
                <td className="num">{t(LOT_STATUS_LABEL[lot.status])}</td>
              </Row>
            );
          })}
        </DataTable>
      </Card>

      {/* Product / Sale Margin & Markup */}
      <Card>
        <h2 className="font-display lom-h2">{t('marginTitle')}</h2>
        <DataTable
          head={
            <>
              <th>{t('colInvoice')}</th>
              <th>{t('colChannel')}</th>
              <th className="num">{t('colCostUnit')}</th>
              <th className="num">{t('fieldSaleRate')}</th>
              <th className="num">{t('fieldProfitPerUnit')}</th>
              <th className="num">{t('fieldMarginPct')}</th>
              <th className="num">{t('fieldMarkupPct')}</th>
            </>
          }
        >
          {activeSales.map((s) => {
            const profitUnit = s.unitRatePaisa - s.unitCostPaisa;
            const margin = s.unitRatePaisa > 0 ? ((profitUnit / s.unitRatePaisa) * 100).toFixed(2) : '0.00';
            const markup = s.unitCostPaisa > 0 ? ((profitUnit / s.unitCostPaisa) * 100).toFixed(2) : '0.00';
            return (
              <Row key={s.id}>
                <td><Num strong>{s.serialNo}</Num></td>
                <td>{t(CHANNEL_LABEL[s.channel])}</td>
                <td className="num"><Num>{formatRs(s.unitCostPaisa)}</Num></td>
                <td className="num"><Num>{formatRs(s.unitRatePaisa)}</Num></td>
                <td className="num" style={{ fontWeight: 700, color: profitUnit >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
                  <Num>{formatRs(profitUnit)}</Num>
                </td>
                <td className="num"><Num>{margin}%</Num></td>
                <td className="num"><Num>{markup}%</Num></td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
    </Page>
  );
}

type ReportTab = 'pnl' | 'bought' | 'sold' | 'sent_dyeing' | 'rcv_dyeing' | 'waste_barhoti' | 'stock';

function StatTile({ label, value, color, size = 24 }: { label: string; value: number; color?: string; size?: number }) {
  return (
    <Card style={{ padding: '16px' }}>
      <div className="lom-muted" style={{ fontSize: '12px' }}>{label}</div>
      <div className="amount-display" style={{ fontSize: `${size}px`, marginTop: '8px', color }}>
        <AnimatedNumber value={value} formatter={formatRs} />
      </div>
    </Card>
  );
}

export function ReportsPage() {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  const [tab, setTab] = useState<ReportTab>('pnl');
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const totalSalesPaisa = state.sales.filter((s) => s.status === 'active').reduce((acc, s) => acc + s.totalPaisa, 0);
  const totalCogsPaisa = state.sales
    .filter((s) => s.status === 'active')
    .reduce((acc, s) => acc + (s.itemKind === 'suit' ? s.unitCostPaisa * s.quantity : Math.round((s.unitCostPaisa * s.quantity) / 100)), 0);
  const generalExpensesPaisa = state.paymentsExpenses
    .filter((p) => p.docType === 'EXP' && p.status === 'active' && !p.lotId)
    .reduce((acc, p) => acc + p.amountPaisa, 0);
  const grossProfitPaisa = totalSalesPaisa - totalCogsPaisa;
  const netProfitPaisa = grossProfitPaisa - generalExpensesPaisa;

  const pressingDocs = state.stageDocs.filter((d) => d.stage === 'pressing' && d.status === 'active');
  const totalBarhotiCm = pressingDocs.reduce((acc, d) => acc + d.barhotiCm, 0);
  const totalStockValuePaisa = state.rolls.reduce((acc, r) => acc + r.costPaisa, 0);

  const purchases = state.stageDocs.filter((d) => d.docType === 'PUR' && d.status === 'active');
  const activeSales = state.sales.filter((s) => s.status === 'active');
  const dyeingIssued = state.challans.filter((c) => c.stage === 'dyeing' && c.status !== 'cancelled');
  const dyeingReceived = state.stageDocs.filter((d) => d.docType === 'RCV' && d.status === 'active');
  const stockRolls = state.rolls.filter((r) => r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0);

  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'pnl', label: t('rptPnl') },
    { id: 'bought', label: t('rptBought') },
    { id: 'sold', label: t('rptSold') },
    { id: 'sent_dyeing', label: t('rptSentDyeing') },
    { id: 'rcv_dyeing', label: t('rptRcvDyeing') },
    { id: 'waste_barhoti', label: t('rptWaste') },
    { id: 'stock', label: t('rptStock') },
  ];

  return (
    <Page>
      <PageHeader
        title={t('navReports')}
        sub={t('reportsSub')}
        actions={
          <SquircleButton
            variant="primary"
            size="sm"
            radius={12}
            onClick={() =>
              setPrintDoc({
                title: t('printPnlTitle'),
                serialNo: 'RPT-PNL',
                date: new Date().toISOString().slice(0, 10),
                partyName: 'LOM Factory',
                items: [
                  { label: t('pnlSalesRevenue'), qty: t('pnlInvoices', { n: activeSales.length }), rate: '—', amount: formatRs(totalSalesPaisa) },
                  { label: t('pnlCogs'), qty: '—', rate: '—', amount: formatRs(totalCogsPaisa) },
                  { label: t('pnlGross'), qty: '—', rate: '—', amount: formatRs(grossProfitPaisa) },
                  { label: t('pnlExpenses'), qty: '—', rate: '—', amount: formatRs(generalExpensesPaisa) },
                ],
                totalLabel: t('pnlNet'),
                totalValue: formatRs(netProfitPaisa),
              })
            }
          >
            <Printer size={14} />
            <span>{t('printA4Btn')}</span>
          </SquircleButton>
        }
      />

      <Segmented options={tabs} value={tab} onChange={setTab} label={t('reportTabsLabel')} />

      <TabPanel id={tab}>
        {tab === 'pnl' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '12px' }}>
            <StatTile label={t('pnlSalesRevenue')} value={totalSalesPaisa} />
            <StatTile label={t('pnlGross')} value={grossProfitPaisa} color="var(--status-success)" />
            <StatTile
              label={t('pnlNetAfter')}
              value={netProfitPaisa}
              color={netProfitPaisa >= 0 ? 'var(--status-success)' : 'var(--status-danger)'}
            />
            <Card style={{ padding: '16px' }}>
              <div className="lom-muted" style={{ fontSize: '12px' }}>{t('pnlBarhotiStock')}</div>
              <div className="amount-display" style={{ fontSize: '20px', marginTop: '8px' }}>
                +{formatMeters(totalBarhotiCm)} · {formatRs(totalStockValuePaisa)}
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'bought' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('colSerial')}</th>
                  <th>{t('fieldDate')}</th>
                  <th>{t('fieldLot')}</th>
                  <th className="num">{t('fieldMeters')}</th>
                  <th className="num">{t('colCost')}</th>
                </>
              }
            >
              {purchases.map((p) => {
                const lot = state.lots.find((l) => l.id === p.lotId);
                return (
                  <Row key={p.id}>
                    <td><Num strong>{p.serialNo}</Num></td>
                    <td><Num>{p.date}</Num></td>
                    <td><Num>{lot?.lotCode}</Num></td>
                    <td className="num"><Num>{formatMeters(p.outputQty)}</Num></td>
                    <td className="num"><Num strong>{formatRs(p.costPaisa)}</Num></td>
                  </Row>
                );
              })}
            </DataTable>
          </Card>
        ) : null}

        {tab === 'sold' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('colSerial')}</th>
                  <th>{t('colChannel')}</th>
                  <th className="num">{t('colQty')}</th>
                  <th className="num">{t('colRevenue')}</th>
                </>
              }
            >
              {activeSales.map((s) => (
                <Row key={s.id}>
                  <td><Num strong>{s.serialNo}</Num></td>
                  <td>{t(CHANNEL_LABEL[s.channel])}</td>
                  <td className="num"><Num>{s.itemKind === 'suit' ? t('unitSuits', { n: s.quantity }) : formatMeters(s.quantity)}</Num></td>
                  <td className="num"><Num strong>{formatRs(s.totalPaisa)}</Num></td>
                </Row>
              ))}
            </DataTable>
          </Card>
        ) : null}

        {tab === 'sent_dyeing' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('fieldChallan')}</th>
                  <th>{t('fieldDyer')}</th>
                  <th className="num">{t('colSent')}</th>
                  <th className="num">{t('colPending')}</th>
                </>
              }
            >
              {dyeingIssued.map((c) => (
                <Row key={c.id}>
                  <td><Num strong>{c.issSerial}</Num></td>
                  <td>{state.parties.find((p) => p.id === c.partyId)?.name}</td>
                  <td className="num"><Num>{formatMeters(c.sentQty)}</Num></td>
                  <td className="num"><Num strong>{formatMeters(c.sentQty - c.receivedQty)}</Num></td>
                </Row>
              ))}
            </DataTable>
          </Card>
        ) : null}

        {tab === 'rcv_dyeing' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('colSlip')}</th>
                  <th>{t('fieldDyer')}</th>
                  <th className="num">{t('colReceived')}</th>
                  <th className="num">{t('colDyeingCost')}</th>
                </>
              }
            >
              {dyeingReceived.map((r) => (
                <Row key={r.id}>
                  <td><Num strong>{r.serialNo}</Num></td>
                  <td>{state.parties.find((p) => p.id === r.partyId)?.name}</td>
                  <td className="num"><Num>{formatMeters(r.outputQty)}</Num></td>
                  <td className="num"><Num strong>{formatRs(r.costPaisa)}</Num></td>
                </Row>
              ))}
            </DataTable>
          </Card>
        ) : null}

        {tab === 'waste_barhoti' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('colJob')}</th>
                  <th className="num">{t('colInput')}</th>
                  <th className="num">{t('colOutput')}</th>
                  <th className="num">{t('colBarhotiWaste')}</th>
                </>
              }
            >
              {pressingDocs.map((d) => (
                <Row key={d.id}>
                  <td><Num strong>{d.serialNo}</Num></td>
                  <td className="num"><Num>{formatMeters(d.inputQty)}</Num></td>
                  <td className="num"><Num>{formatMeters(d.outputQty)}</Num></td>
                  <td className="num" style={{ fontWeight: 700, color: d.barhotiCm >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
                    <Num>{d.barhotiCm >= 0 ? `+${formatMeters(d.barhotiCm)}` : `-${formatMeters(Math.abs(d.barhotiCm))}`}</Num>
                  </td>
                </Row>
              ))}
            </DataTable>
          </Card>
        ) : null}

        {tab === 'stock' ? (
          <Card>
            <DataTable
              head={
                <>
                  <th>{t('fieldRollId')}</th>
                  <th>{t('colStage')}</th>
                  <th className="num">{t('colQty')}</th>
                  <th className="num">{t('colStockValue')}</th>
                </>
              }
            >
              {stockRolls.map((r) => (
                <Row key={r.id}>
                  <td><Num strong>{r.rollCode}</Num></td>
                  <td>{t(STAGE_LABEL[r.stage])}</td>
                  <td className="num"><Num>{r.suitsCount > 0 ? t('unitSuits', { n: r.suitsCount }) : formatMeters(r.metersCm)}</Num></td>
                  <td className="num"><Num strong>{formatRs(r.costPaisa)}</Num></td>
                </Row>
              ))}
            </DataTable>
          </Card>
        ) : null}
      </TabPanel>

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </Page>
  );
}

export function SettingsPage() {
  const { t } = useI18n();
  const { state, mutate } = useFactoryStore();
  const [theme, setTheme] = useState<Theme>(getStoredTheme);
  const [name, setName] = useState(state.companyName);
  const [phone, setPhone] = useState(state.companyPhone);
  const [address, setAddress] = useState(state.companyAddress);
  const [wholesalePct, setWholesalePct] = useState(String(wholesaleBp(state) / 100));
  const [msg, setMsg] = useState<BannerMsg>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await mutate((draft) => {
        draft.companyName = name;
        draft.companyPhone = phone;
        draft.companyAddress = address;
        // Settings is an Admin-only screen, so only the owner can change the wholesale discount
        const pct = Number(wholesalePct);
        if (Number.isFinite(pct) && pct >= 0 && pct <= 50) draft.wholesaleDiscountBp = Math.round(pct * 100);
      });
      setMsg({ tone: 'ok', text: t('msgSettingsSaved') });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const chooseTheme = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
  };

  return (
    <Page>
      <PageHeader title={t('navSettings')} sub={t('settingsSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleSave} className="lom-form-grid">
        <Field label={t('fieldCompanyName')}>
          <input value={name} onChange={(e) => setName(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldPhone')}>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" inputMode="tel" className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldAddress')}>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldWholesalePct')}>
          <input
            type="number"
            min="0"
            max="50"
            step="0.5"
            required
            value={wholesalePct}
            onChange={(e) => setWholesalePct(e.target.value)}
            onBlur={() => setWholesalePct(tidyNumberInput(wholesalePct, 1))}
            className="lom-input sq-12"
          />
          <span className="lom-field-hint">{t('wholesalePctHint')}</span>
        </Field>
        <SaveBar>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Check size={16} />
            <span>{t('saveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card className="lom-stack">
        <h2 className="font-display lom-h2" style={{ margin: 0 }}>{t('settingsTheme')}</h2>
        <ThemeToggle theme={theme} onChange={chooseTheme} label={t('settingsTheme')} lightName={t('themeLight')} darkName={t('themeDark')} />
      </Card>
    </Page>
  );
}
