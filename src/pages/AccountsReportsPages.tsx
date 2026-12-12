import { Download, Lock, Printer, Receipt, RotateCcw, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PreviewUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { SquircleButton } from '../components/ui/SquircleButton';
import { useI18n } from '../i18n';
import { getAccountBalancePaisa, verifyLedgerBalances } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';

export function LedgersPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const [accountKey, setAccountKey] = useState<string>('cash');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [payAcct, setPayAcct] = useState<'cash' | 'bank'>('cash');
  const [partyId, setPartyId] = useState(state.parties[0]?.id ?? '');
  const [amountRs, setAmountRs] = useState('10000');
  const [notes, setNotes] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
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

  const receivables = state.parties
    .map((p) => ({ party: p, bal: getAccountBalancePaisa(state, `party:${p.id}`) }))
    .filter((x) => x.bal > 0);
  const payables = state.parties
    .map((p) => ({ party: p, bal: getAccountBalancePaisa(state, `party:${p.id}`) }))
    .filter((x) => x.bal < 0);

  const handlePayment = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      mutate((draft) => {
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
          notes,
        });
      });
      setNotes('');
      setMsg({ tone: 'ok', text: `Payment ${serial} posted.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleCloseDay = () => {
    setMsg(null);
    const today = new Date().toISOString().slice(0, 10);
    try {
      mutate((draft) => {
        actions.closeBusinessDay(draft, { date: today, closedBy: user.full_name });
      });
      setMsg({ tone: 'ok', text: `Business day ${today} closed & locked.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleExportCsv = () => {
    const header = 'Date,Serial,Description,Debit(Rs),Credit(Rs),Balance(Rs)\n';
    const body = rowsWithBalance
      .map((r) => `${r.date},${r.serialNo},"${r.description}",${r.debitPaisa / 100},${r.creditPaisa / 100},${r.runningBalancePaisa / 100}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lom-ledger-${accountKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const balanceCheck = verifyLedgerBalances(state);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navLedgers')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Double-entry ledger · {balanceCheck.balanced ? 'Balanced' : 'Unbalanced'} ({formatRs(balanceCheck.totalDebits)})
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <SquircleButton variant="glass" size="sm" radius={12} onClick={handleExportCsv}>
            <Download size={14} /><span>{t('exportCsvBtn')}</span>
          </SquircleButton>
          <SquircleButton
            variant="glass"
            size="sm"
            radius={12}
            onClick={() =>
              setPrintDoc({
                title: `Ledger — ${accountKey}`,
                serialNo: 'LEDGER',
                date: new Date().toISOString().slice(0, 10),
                partyName: accountKey,
                items: rowsWithBalance.map((r) => ({
                  label: `${r.date} · ${r.serialNo} · ${r.description}`,
                  qty: formatRs(r.debitPaisa),
                  rate: formatRs(r.creditPaisa),
                  amount: formatRs(r.runningBalancePaisa),
                })),
                totalLabel: 'Closing Balance',
                totalValue: formatRs(running),
              })
            }
          >
            <Printer size={14} /><span>{t('printA4Btn')}</span>
          </SquircleButton>
          {user.role === 'admin' ? (
            <SquircleButton variant="primary" size="sm" radius={12} onClick={handleCloseDay}>
              <Lock size={14} /><span>{t('dayCloseBtn')}</span>
            </SquircleButton>
          ) : null}
        </div>
      </div>

      {msg ? (
        <div className="sq-12" style={{ padding: '10px 14px', background: msg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)', color: msg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '13px', fontWeight: 600 }}>
          {msg.text}
        </div>
      ) : null}

      {/* Simple Money In / Money Out form */}
      <form onSubmit={handlePayment} className="solid-card sq-24" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
        <select value={direction} onChange={(e) => setDirection(e.target.value as 'in' | 'out')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          <option value="in">{t('moneyInBtn')}</option>
          <option value="out">{t('moneyOutBtn')}</option>
        </select>
        <select value={payAcct} onChange={(e) => setPayAcct(e.target.value as 'cash' | 'bank')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          <option value="cash">Cash</option>
          <option value="bank">Bank</option>
        </select>
        <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          {state.parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="number" min="1" value={amountRs} onChange={(e) => setAmountRs(e.target.value)} placeholder="Amount (Rs)" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <SquircleButton type="submit" variant="primary" radius={12}>Post Payment (PAY)</SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <select value={accountKey} onChange={(e) => setAccountKey(e.target.value)} className="sq-12" style={{ padding: '9px 12px', border: '1px solid var(--border-default)', fontWeight: 700 }}>
            <option value="cash">Cash Drawer ({formatRs(getAccountBalancePaisa(state, 'cash'))})</option>
            <option value="bank">Bank Accounts ({formatRs(getAccountBalancePaisa(state, 'bank'))})</option>
            {state.parties.map((p) => (
              <option key={p.id} value={`party:${p.id}`}>
                {p.name} ({formatRs(getAccountBalancePaisa(state, `party:${p.id}`))})
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" className="sq-12" style={{ padding: '7px 10px', border: '1px solid var(--border-default)', fontSize: '12.5px' }} />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" className="sq-12" style={{ padding: '7px 10px', border: '1px solid var(--border-default)', fontSize: '12.5px' }} />
            {(fromDate || toDate) ? (
              <SquircleButton variant="glass" size="sm" radius={8} onClick={() => { setFromDate(''); setToDate(''); }}>
                Clear
              </SquircleButton>
            ) : null}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Date</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Description</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>{t('ledgerDebit')}</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>{t('ledgerCredit')}</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>{t('ledgerBalance')}</th>
              </tr>
            </thead>
            <tbody>
              {rowsWithBalance.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px' }}>{r.date}</td>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{r.serialNo}</td>
                  <td style={{ padding: '8px' }}>{r.description}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{r.debitPaisa > 0 ? formatRs(r.debitPaisa) : '—'}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{r.creditPaisa > 0 ? formatRs(r.creditPaisa) : '—'}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(r.runningBalancePaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receivables & Payables with 1-click partial payment */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        <div className="solid-card sq-24" style={{ padding: '16px' }}>
          <h2 className="font-display" style={{ margin: '0 0 10px 0', fontSize: '15px', color: 'var(--status-success)' }}>
            Receivables ({receivables.length})
          </h2>
          {receivables.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No pending receivables.</div>
          ) : (
            receivables.map(({ party, bal }) => (
              <div key={party.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-default)', fontSize: '13px' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{party.name}</div>
                  <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatRs(bal)}</div>
                </div>
                <SquircleButton
                  variant="glass"
                  size="sm"
                  radius={8}
                  onClick={() => {
                    setDirection('in');
                    setPartyId(party.id);
                    setAmountRs(String(Math.round(bal / 100)));
                    setAccountKey(`party:${party.id}`);
                  }}
                >
                  Receive
                </SquircleButton>
              </div>
            ))
          )}
        </div>

        <div className="solid-card sq-24" style={{ padding: '16px' }}>
          <h2 className="font-display" style={{ margin: '0 0 10px 0', fontSize: '15px', color: 'var(--accent-rust)' }}>
            Payables ({payables.length})
          </h2>
          {payables.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No pending payables.</div>
          ) : (
            payables.map(({ party, bal }) => (
              <div key={party.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-default)', fontSize: '13px' }}>
                <div>
                  <div style={{ fontWeight: 700 }}>{party.name}</div>
                  <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatRs(Math.abs(bal))}</div>
                </div>
                <SquircleButton
                  variant="glass"
                  size="sm"
                  radius={8}
                  onClick={() => {
                    setDirection('out');
                    setPartyId(party.id);
                    setAmountRs(String(Math.round(Math.abs(bal) / 100)));
                    setAccountKey(`party:${party.id}`);
                  }}
                >
                  Pay
                </SquircleButton>
              </div>
            ))
          )}
        </div>
      </div>

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

export function ExpensesPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const [category, setCategory] = useState('Electricity');
  const [lotId, setLotId] = useState('');
  const [acct, setAcct] = useState<'cash' | 'bank'>('cash');
  const [amountRs, setAmountRs] = useState('15000');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const expenses = state.paymentsExpenses.filter((p) => p.docType === 'EXP');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      mutate((draft) => {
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
      setMsg({ tone: 'ok', text: `Expense ${serial} recorded.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navExpenses')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            General factory overhead (rent, electricity, salaries) or lot-assigned expenses
          </p>
        </div>
        <Receipt size={20} style={{ color: 'var(--brand-green)' }} />
      </div>

      {msg ? (
        <div className="sq-12" style={{ padding: '10px 14px', background: msg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)', color: msg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '13px', fontWeight: 600 }}>
          {msg.text}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="solid-card sq-24" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
        <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <select value={lotId} onChange={(e) => setLotId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          <option value="">General (P&amp;L Overhead)</option>
          {state.lots.map((l) => <option key={l.id} value={l.id}>Assign to {l.lotCode}</option>)}
        </select>
        <select value={acct} onChange={(e) => setAcct(e.target.value as 'cash' | 'bank')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          <option value="cash">Cash</option>
          <option value="bank">Bank</option>
        </select>
        <input type="number" min="1" value={amountRs} onChange={(e) => setAmountRs(e.target.value)} placeholder="Amount (Rs)" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <SquircleButton type="submit" variant="primary" radius={12}>Save Expense (EXP)</SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Date</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Category</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Account</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((ex) => (
              <tr key={ex.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{ex.serialNo}</td>
                <td dir="ltr" style={{ padding: '8px' }}>{ex.date}</td>
                <td style={{ padding: '8px' }}>{ex.category}</td>
                <td style={{ padding: '8px' }}>{ex.accountType}</td>
                <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(ex.amountPaisa)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CostingPage() {
  const { t } = useI18n();
  const { state } = useFactoryStore();

  const activeSales = state.sales.filter((s) => s.status === 'active');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navCosting')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Lot-by-lot accumulated cost, unit cost, sale rate, profit/unit, margin % &amp; markup %
        </p>
      </div>

      {/* Lot-by-lot accumulated cost */}
      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <h2 className="font-display" style={{ margin: '0 0 10px 0', fontSize: '15px' }}>Lot Cost Accumulation</h2>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Lot</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Fabric</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Accumulated Cost</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Remaining Stock</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {state.lots.map((lot) => {
              const lotRolls = state.rolls.filter((r) => r.lotId === lot.id);
              const remSuits = lotRolls.reduce((a, r) => a + r.suitsCount, 0);
              const remCm = lotRolls.reduce((a, r) => a + r.metersCm, 0);
              return (
                <tr key={lot.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{lot.lotCode}</td>
                  <td style={{ padding: '8px' }}>{lot.fabricName}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(lot.totalCostPaisa)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>
                    {remSuits > 0 ? `${remSuits} suits` : ''}{remSuits > 0 && remCm > 0 ? ' · ' : ''}{remCm > 0 ? formatMeters(remCm) : remSuits === 0 ? 'Sold out' : ''}
                  </td>
                  <td style={{ padding: '8px', textAlign: 'end' }}>{lot.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Product / Sale Margin & Markup */}
      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <h2 className="font-display" style={{ margin: '0 0 10px 0', fontSize: '15px' }}>Product Cost, Rate &amp; Profit Margin</h2>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Invoice</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Channel</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Cost / unit</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Sale rate</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Profit / unit</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Margin %</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Markup %</th>
            </tr>
          </thead>
          <tbody>
            {activeSales.map((s) => {
              const profitUnit = s.unitRatePaisa - s.unitCostPaisa;
              const margin = s.unitRatePaisa > 0 ? ((profitUnit / s.unitRatePaisa) * 100).toFixed(2) : '0.00';
              const markup = s.unitCostPaisa > 0 ? ((profitUnit / s.unitCostPaisa) * 100).toFixed(2) : '0.00';
              return (
                <tr key={s.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{s.serialNo}</td>
                  <td style={{ padding: '8px' }}>{s.channel}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatRs(s.unitCostPaisa)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatRs(s.unitRatePaisa)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700, color: profitUnit >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
                    {formatRs(profitUnit)}
                  </td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{margin}%</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{markup}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type ReportTab = 'pnl' | 'bought' | 'sold' | 'sent_dyeing' | 'rcv_dyeing' | 'waste_barhoti' | 'stock';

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
    { id: 'pnl', label: 'Profit & Loss' },
    { id: 'bought', label: 'Cloth Bought' },
    { id: 'sold', label: 'Cloth & Suits Sold' },
    { id: 'sent_dyeing', label: 'Sent to Dyeing' },
    { id: 'rcv_dyeing', label: 'Received from Dyeing' },
    { id: 'waste_barhoti', label: 'Waste & Barhoti' },
    { id: 'stock', label: 'Stock' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navReports')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Cloth bought, sold, sent/received from dyeing, waste &amp; barhoti, stock, and Profit &amp; Loss
          </p>
        </div>
        <SquircleButton
          variant="primary"
          size="sm"
          radius={12}
          onClick={() =>
            setPrintDoc({
              title: 'Profit & Loss Report',
              serialNo: 'RPT-PNL',
              date: new Date().toISOString().slice(0, 10),
              partyName: 'LOM Factory',
              items: [
                { label: 'Total Sales Revenue', qty: `${activeSales.length} invoices`, rate: '—', amount: formatRs(totalSalesPaisa) },
                { label: 'Cost of Goods Sold (COGS)', qty: '—', rate: '—', amount: formatRs(totalCogsPaisa) },
                { label: 'Gross Profit', qty: '—', rate: '—', amount: formatRs(grossProfitPaisa) },
                { label: 'General Expenses', qty: '—', rate: '—', amount: formatRs(generalExpensesPaisa) },
              ],
              totalLabel: 'Net Profit',
              totalValue: formatRs(netProfitPaisa),
            })
          }
        >
          <Printer size={14} /><span>{t('printA4Btn')}</span>
        </SquircleButton>
      </div>

      {/* Report Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {tabs.map((tb) => (
          <SquircleButton
            key={tb.id}
            variant={tab === tb.id ? 'primary' : 'glass'}
            size="sm"
            radius={12}
            onClick={() => setTab(tb.id)}
          >
            {tb.label}
          </SquircleButton>
        ))}
      </div>

      {tab === 'pnl' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div className="solid-card sq-24" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Sales Revenue</div>
            <div className="amount-display" style={{ fontSize: '24px', marginTop: '6px' }}>{formatRs(totalSalesPaisa)}</div>
          </div>
          <div className="solid-card sq-24" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Gross Profit</div>
            <div className="amount-display" style={{ fontSize: '24px', marginTop: '6px', color: 'var(--status-success)' }}>{formatRs(grossProfitPaisa)}</div>
          </div>
          <div className="solid-card sq-24" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Net Profit (after expenses)</div>
            <div className="amount-display" style={{ fontSize: '24px', marginTop: '6px', color: netProfitPaisa >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>{formatRs(netProfitPaisa)}</div>
          </div>
          <div className="solid-card sq-24" style={{ padding: '16px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Net Barhoti / Stock Value</div>
            <div className="amount-display" style={{ fontSize: '20px', marginTop: '6px' }}>+{formatMeters(totalBarhotiCm)} · {formatRs(totalStockValuePaisa)}</div>
          </div>
        </div>
      ) : null}

      {tab === 'bought' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Date</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Lot</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Meters</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Cost</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map((p) => {
                const lot = state.lots.find((l) => l.id === p.lotId);
                return (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                    <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{p.serialNo}</td>
                    <td dir="ltr" style={{ padding: '8px' }}>{p.date}</td>
                    <td style={{ padding: '8px' }}>{lot?.lotCode}</td>
                    <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(p.outputQty)}</td>
                    <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(p.costPaisa)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'sold' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Channel</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Qty</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {activeSales.map((s) => (
                <tr key={s.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{s.serialNo}</td>
                  <td style={{ padding: '8px' }}>{s.channel}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{s.itemKind === 'suit' ? `${s.quantity} suits` : formatMeters(s.quantity)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(s.totalPaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'sent_dyeing' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Challan</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Dyer</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Sent</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Pending</th>
              </tr>
            </thead>
            <tbody>
              {dyeingIssued.map((c) => (
                <tr key={c.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{c.issSerial}</td>
                  <td style={{ padding: '8px' }}>{state.parties.find((p) => p.id === c.partyId)?.name}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(c.sentQty)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatMeters(c.sentQty - c.receivedQty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'rcv_dyeing' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Slip</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Dyer</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Received</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Dyeing Cost</th>
              </tr>
            </thead>
            <tbody>
              {dyeingReceived.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{r.serialNo}</td>
                  <td style={{ padding: '8px' }}>{state.parties.find((p) => p.id === r.partyId)?.name}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(r.outputQty)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(r.costPaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'waste_barhoti' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Job</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Input</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Output</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Barhoti / Waste</th>
              </tr>
            </thead>
            <tbody>
              {pressingDocs.map((d) => (
                <tr key={d.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{d.serialNo}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(d.inputQty)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(d.outputQty)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700, color: d.barhotiCm >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
                    {d.barhotiCm >= 0 ? `+${formatMeters(d.barhotiCm)}` : `-${formatMeters(Math.abs(d.barhotiCm))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'stock' ? (
        <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Roll ID</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Stage</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Qty</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Stock Value</th>
              </tr>
            </thead>
            <tbody>
              {stockRolls.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{r.rollCode}</td>
                  <td style={{ padding: '8px' }}>{r.stage}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{r.suitsCount > 0 ? `${r.suitsCount} suits` : formatMeters(r.metersCm)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(r.costPaisa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

export function SettingsPage() {
  const { t } = useI18n();
  const { state, mutate, exportBackupJson, importBackupJson, resetDemo } = useFactoryStore();
  const [name, setName] = useState(state.companyName);
  const [phone, setPhone] = useState(state.companyPhone);
  const [address, setAddress] = useState(state.companyAddress);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    mutate((draft) => {
      draft.companyName = name;
      draft.companyPhone = phone;
      draft.companyAddress = address;
    });
    setMsg('Company settings saved.');
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([exportBackupJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lom-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navSettings')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Company details, backup &amp; restore, and demo data controls
        </p>
      </div>
      {msg ? <div className="sq-12" style={{ padding: '10px 14px', background: 'var(--status-success-bg)', color: 'var(--status-success)', fontSize: '13px', fontWeight: 600 }}>{msg}</div> : null}

      <form onSubmit={handleSave} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Company Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Phone</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Address</span>
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <SquircleButton type="submit" variant="primary" radius={12}>{t('saveBtn')}</SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <SquircleButton variant="green" radius={12} onClick={handleDownloadBackup}>
          <Download size={14} /><span>Download JSON Backup</span>
        </SquircleButton>
        <label className="sq-12" style={{ padding: '9px 14px', background: 'var(--bg-subtle)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
          <Upload size={14} /><span>Restore JSON Backup</span>
          <input
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => {
                importBackupJson(txt);
                setMsg('Backup restored successfully.');
              });
            }}
          />
        </label>
        <SquircleButton variant="glass" radius={12} onClick={() => { resetDemo(); setMsg('Demo factory data reset.'); }}>
          <RotateCcw size={14} /><span>Reset Demo Data</span>
        </SquircleButton>
      </div>
    </div>
  );
}
