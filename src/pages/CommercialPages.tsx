import { AlertTriangle, Ban, Plus, Printer, ShoppingBag, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PreviewUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { SquircleButton } from '../components/ui/SquircleButton';
import { useI18n } from '../i18n';
import { getAccountBalancePaisa, type PartyType } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';

export function PurchasesPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const suppliers = state.parties.filter((p) => p.partyType === 'supplier');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [lotCode, setLotCode] = useState('LOT-043');
  const [fabricName, setFabricName] = useState('Boski Cotton');
  const [meters, setMeters] = useState('500');
  const [rateRs, setRateRs] = useState('240');
  const [paidRs, setPaidRs] = useState('0');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const purchases = state.stageDocs.filter((d) => d.docType === 'PUR');

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      mutate((draft) => {
        const res = actions.purchaseClothOrYarn(draft, {
          actorName: user.full_name,
          role: user.role,
          lotCode: lotCode.trim(),
          fabricName: fabricName.trim(),
          supplierId: supplierId || suppliers[0]?.id,
          materialType: 'grey_cloth',
          quantity: Math.round(Number(meters) * 100),
          ratePerUnitPaisa: Math.round(Number(rateRs) * 100),
          paidPaisa: Math.round(Number(paidRs || 0) * 100),
          paymentMethod: 'cash',
          date: new Date().toISOString().slice(0, 10),
        });
        info = `${res.purSerial} created (${res.rollCode}, ${formatRs(res.totalCostPaisa)}).`;
      });
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleCancel = (serialNo: string) => {
    const reason = window.prompt(t('fieldCancelReason'));
    if (!reason) return;
    setMsg(null);
    try {
      mutate((draft) => {
        actions.cancelPurchaseDocument(draft, {
          actorName: user.full_name,
          role: user.role,
          serialNo,
          reason,
        });
      });
      setMsg({ tone: 'ok', text: `${serialNo} cancelled.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Cancel blocked' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navPurchases')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Purchase grey cloth (PUR-xxxx), auto-assign Roll ID, and post double-entry supplier ledger
        </p>
      </div>

      {msg ? (
        <div className="sq-12" style={{ padding: '10px 14px', background: msg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)', color: msg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '13px', fontWeight: 600 }}>
          {msg.text}
        </div>
      ) : null}

      <form onSubmit={handleCreate} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px', alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>{t('fieldLot')}</span>
          <input value={lotCode} onChange={(e) => setLotCode(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Fabric</span>
          <input value={fabricName} onChange={(e) => setFabricName(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Supplier</span>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Meters</span>
          <input type="number" min="1" value={meters} onChange={(e) => setMeters(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Rate (Rs/m)</span>
          <input type="number" min="1" value={rateRs} onChange={(e) => setRateRs(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Paid now (Rs)</span>
          <input type="number" min="0" value={paidRs} onChange={(e) => setPaidRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <SquircleButton type="submit" variant="primary" radius={12}><Plus size={14} /><span>Save Purchase</span></SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Date</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Lot / Supplier</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Qty</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Total</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {purchases.map((p) => {
              const lot = state.lots.find((l) => l.id === p.lotId);
              const sup = state.parties.find((x) => x.id === p.partyId)?.name ?? 'Supplier';
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-default)', opacity: p.status === 'cancelled' ? 0.55 : 1 }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{p.serialNo}</td>
                  <td dir="ltr" style={{ padding: '8px' }}>{p.date}</td>
                  <td style={{ padding: '8px' }}>{lot?.lotCode} · {sup}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(p.outputQty)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(p.costPaisa)}</td>
                  <td style={{ padding: '8px', textAlign: 'end', display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                    <SquircleButton
                      variant="glass"
                      size="sm"
                      radius={8}
                      onClick={() =>
                        setPrintDoc({
                          title: 'Purchase Voucher',
                          serialNo: p.serialNo,
                          date: p.date,
                          partyName: sup,
                          stamp: p.status === 'cancelled' ? 'CANCELLED' : 'PAID',
                          items: [{ label: `${lot?.lotCode} · ${lot?.fabricName}`, qty: formatMeters(p.outputQty), rate: '—', amount: formatRs(p.costPaisa) }],
                          totalLabel: 'Total Purchase',
                          totalValue: formatRs(p.costPaisa),
                        })
                      }
                    >
                      <Printer size={12} />
                    </SquircleButton>
                    {p.status === 'active' ? (
                      <SquircleButton variant="glass" size="sm" radius={8} onClick={() => handleCancel(p.serialNo)}>
                        <Ban size={12} />
                      </SquircleButton>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

export function SalesPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const sellableRolls = state.rolls.filter((r) => r.suitsCount > 0 || (r.metersCm > 0 && (r.stage === 'ready_sold' || r.stage === 'pressing' || r.stage === 'grey_cloth')));
  const customers = state.parties.filter((p) => p.partyType === 'wholesaler' || p.partyType === 'shop_customer');

  const [channel, setChannel] = useState<'shop' | 'wholesale'>('shop');
  const [partyId, setPartyId] = useState(customers[0]?.id ?? '');
  const [rollId, setRollId] = useState(sellableRolls[0]?.id ?? '');
  const [qty, setQty] = useState('10');
  const [rateRs, setRateRs] = useState('1900');
  const [discountRs, setDiscountRs] = useState('0');
  const [paidRs, setPaidRs] = useState('19000');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'credit'>('cash');
  const [confirmBelowCost, setConfirmBelowCost] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const selectedRoll = sellableRolls.find((r) => r.id === rollId) ?? sellableRolls[0];
  const isSuit = Boolean(selectedRoll && selectedRoll.suitsCount > 0);
  const unitCostPaisa = selectedRoll
    ? isSuit
      ? Math.round(selectedRoll.costPaisa / selectedRoll.suitsCount)
      : Math.round((selectedRoll.costPaisa * 100) / selectedRoll.metersCm)
    : 0;
  const totalPaisa = Math.max(0, Math.round(Number(qty || 0) * Number(rateRs || 0) * 100) - Math.round(Number(discountRs || 0) * 100));
  const cogsPreviewPaisa = Math.round(Number(qty || 0) * unitCostPaisa);
  const isBelowCost = totalPaisa > 0 && totalPaisa < cogsPreviewPaisa;
  const canDiscount = user.role === 'admin' || user.flags.can_give_discount;
  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;

  const handleSaveSale = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (isBelowCost && !confirmBelowCost) {
      setMsg({ tone: 'err', text: t('belowCostWarning') });
      return;
    }
    try {
      let serial = '';
      mutate((draft) => {
        const res = actions.recordSale(draft, {
          actorName: user.full_name,
          role: user.role,
          channel,
          partyId: partyId || customers[0]?.id,
          rollId: selectedRoll.id,
          quantity: isSuit ? Number(qty) : Math.round(Number(qty) * 100),
          unitRatePaisa: Math.round(Number(rateRs) * 100),
          discountPaisa: canDiscount ? Math.round(Number(discountRs || 0) * 100) : 0,
          paidPaisa: paymentMethod === 'credit' ? 0 : Math.round(Number(paidRs || 0) * 100),
          paymentMethod,
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.salSerial;
      });
      setConfirmBelowCost(false);
      setMsg({ tone: 'ok', text: `Invoice ${serial} saved (${formatRs(totalPaisa)}).` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleCancelSale = (serialNo: string) => {
    const reason = window.prompt(t('fieldCancelReason'));
    if (!reason) return;
    try {
      mutate((draft) => actions.cancelSaleDocument(draft, { actorName: user.full_name, role: user.role, serialNo, reason }));
      setMsg({ tone: 'ok', text: `${serialNo} cancelled and stock/ledger reversed.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navSales')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Shop & Wholesale invoices with live totals, below-cost guard, and A4 / thermal receipts
          </p>
        </div>
        <div className="amount-display" style={{ fontSize: '28px', fontWeight: 300 }}>
          {formatRs(totalPaisa)}
        </div>
      </div>

      {msg ? (
        <div className="sq-12" style={{ padding: '10px 14px', background: msg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)', color: msg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '13px', fontWeight: 600 }}>
          {msg.text}
        </div>
      ) : null}

      <form onSubmit={handleSaveSale} className="solid-card sq-24" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Channel</span>
            <select value={channel} onChange={(e) => setChannel(e.target.value as 'shop' | 'wholesale')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
              <option value="shop">{t('channelShop')}</option>
              <option value="wholesale">{t('channelWholesale')}</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Customer</span>
            <select value={partyId} onChange={(e) => setPartyId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Stock Item</span>
            <select value={rollId} onChange={(e) => setRollId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
              {sellableRolls.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rollCode} ({r.suitsCount > 0 ? `${r.suitsCount} suits` : formatMeters(r.metersCm)})
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Qty ({isSuit ? 'suits' : 'meters'})</span>
            <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Rate (Rs)</span>
            <input type="number" min="1" value={rateRs} onChange={(e) => setRateRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          </label>
          {canDiscount ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
              <span>Discount (Rs)</span>
              <input type="number" min="0" value={discountRs} onChange={(e) => setDiscountRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
            </label>
          ) : null}
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
            <span>Payment</span>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'bank' | 'credit')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
              <option value="cash">Cash</option>
              <option value="bank">Bank / IBFT</option>
              <option value="credit">Credit (Due)</option>
            </select>
          </label>
          {paymentMethod !== 'credit' ? (
            <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
              <span>Paid (Rs)</span>
              <input type="number" min="0" value={paidRs} onChange={(e) => setPaidRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
            </label>
          ) : null}
        </div>

        {isBelowCost ? (
          <label className="sq-12" style={{ padding: '10px 12px', background: 'var(--status-warn-bg)', color: 'var(--status-warn)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 700 }}>
            <AlertTriangle size={16} />
            <input type="checkbox" checked={confirmBelowCost} onChange={(e) => setConfirmBelowCost(e.target.checked)} />
            <span>{t('belowCostWarning')} {canSeeCost ? `(Cost: ${formatRs(unitCostPaisa)})` : ''}</span>
          </label>
        ) : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <SquircleButton type="submit" variant="primary" radius={12} disabled={sellableRolls.length === 0}>
            <ShoppingBag size={14} />
            <span>Save Sale Invoice</span>
          </SquircleButton>
        </div>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Serial</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Customer</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Channel</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Qty</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Total</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Status</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {state.sales.map((s) => {
              const partyName = state.parties.find((p) => p.id === s.partyId)?.name ?? 'Customer';
              const stamp: 'PAID' | 'PART PAID' | 'UNPAID' | 'CANCELLED' =
                s.status === 'cancelled'
                  ? 'CANCELLED'
                  : s.paidPaisa >= s.totalPaisa
                    ? 'PAID'
                    : s.paidPaisa > 0
                      ? 'PART PAID'
                      : 'UNPAID';
              return (
                <tr key={s.id} style={{ borderBottom: '1px solid var(--border-default)', opacity: s.status === 'cancelled' ? 0.55 : 1 }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{s.serialNo}</td>
                  <td style={{ padding: '8px' }}>{partyName}</td>
                  <td style={{ padding: '8px' }}>{s.channel}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{s.itemKind === 'suit' ? `${s.quantity} suits` : formatMeters(s.quantity)}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>{formatRs(s.totalPaisa)}</td>
                  <td style={{ padding: '8px', textAlign: 'end', fontWeight: 700, fontSize: '11.5px' }}>{stamp}</td>
                  <td style={{ padding: '8px', textAlign: 'end', display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                    <SquircleButton
                      variant="glass"
                      size="sm"
                      radius={8}
                      onClick={() =>
                        setPrintDoc({
                          title: 'Sale Invoice',
                          serialNo: s.serialNo,
                          date: s.date,
                          partyName,
                          stamp,
                          items: [
                            {
                              label: `${s.itemKind} (${s.channel})`,
                              qty: s.itemKind === 'suit' ? `${s.quantity} suits` : formatMeters(s.quantity),
                              rate: formatRs(s.unitRatePaisa),
                              amount: formatRs(s.totalPaisa),
                            },
                          ],
                          totalLabel: 'Invoice Total',
                          totalValue: formatRs(s.totalPaisa),
                          notes: s.cancelReason ? `Cancelled: ${s.cancelReason}` : undefined,
                        })
                      }
                    >
                      <Printer size={12} />
                    </SquircleButton>
                    {s.status === 'active' ? (
                      <SquircleButton variant="glass" size="sm" radius={8} onClick={() => handleCancelSale(s.serialNo)}>
                        <Ban size={12} />
                      </SquircleButton>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

export function PartiesPage() {
  const { t } = useI18n();
  const { state, mutate } = useFactoryStore();
  const [name, setName] = useState('');
  const [partyType, setPartyType] = useState<PartyType>('wholesaler');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Faisalabad');

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    mutate((draft) => {
      draft.parties.push({
        id: `pty-${Date.now()}`,
        name: name.trim(),
        partyType,
        phone: phone.trim() || '—',
        city: city.trim() || 'Faisalabad',
      });
    });
    setName('');
    setPhone('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navParties')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Suppliers, dyers, knitters, stitchers, wholesalers, shop customers & workers
          </p>
        </div>
        <Users size={20} style={{ color: 'var(--brand-green)' }} />
      </div>

      <form onSubmit={handleAdd} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', alignItems: 'end' }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Party name" required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <select value={partyType} onChange={(e) => setPartyType(e.target.value as PartyType)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
          <option value="supplier">Supplier</option>
          <option value="dyer">Dyer</option>
          <option value="knitter">Knitter</option>
          <option value="stitcher">Stitcher</option>
          <option value="wholesaler">Wholesaler</option>
          <option value="shop_customer">Shop Customer</option>
          <option value="worker">Worker</option>
        </select>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        <SquircleButton type="submit" variant="primary" radius={12}><Plus size={14} /><span>Add Party</span></SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Name</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Type</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>City</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Net Balance</th>
            </tr>
          </thead>
          <tbody>
            {state.parties.map((p) => {
              const bal = getAccountBalancePaisa(state, `party:${p.id}`);
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td style={{ padding: '8px', fontWeight: 700 }}>{p.name}</td>
                  <td style={{ padding: '8px' }}>{p.partyType}</td>
                  <td style={{ padding: '8px' }}>{p.city}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700, color: bal > 0 ? 'var(--status-success)' : bal < 0 ? 'var(--accent-rust)' : 'var(--text-muted)' }}>
                    {formatRs(Math.abs(bal))} {bal > 0 ? '(Receivable)' : bal < 0 ? '(Payable)' : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
