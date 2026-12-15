import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Ban, Check, Lock, Plus, Printer, ShoppingBag, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SignedInUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { saleStamp, saleToPrintDoc } from '../components/print/saleDoc';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { Banner, Card, DataTable, Field, FormHint, Num, Page, PageHeader, Row, SaveBar, type BannerMsg } from '../components/ui/PageKit';
import { LotColorFields, LotSwatch, useLotColor } from '../components/ui/LotColor';
import { SquircleButton } from '../components/ui/SquircleButton';
import { useI18n } from '../i18n';
import { CHANNEL_LABEL, PARTY_TYPE_LABEL, STAMP_LABEL } from '../i18n/labels';
import { getAccountBalancePaisa, type PartyType } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';
import { SPRING_FAST } from '../lib/motion';
import { channelForParty, lastClothPurchase, lastSale, nextLotCode, paisaToInput, suggestedSaleRatePaisa, tidyNumberInput, toInt, useAutoField, wholesaleBp } from '../lib/smartDefaults';

const PARTY_TYPES = Object.keys(PARTY_TYPE_LABEL) as PartyType[];

export function PurchasesPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const suppliers = state.parties.filter((p) => p.partyType === 'supplier');
  const lastPur = lastClothPurchase(state);
  const supplier = useAutoField(lastPur?.supplierId ?? suppliers[0]?.id ?? '', (v) => suppliers.some((p) => p.id === v));
  const lot = useAutoField(nextLotCode(state));
  const fabric = useAutoField(lastPur?.fabricName ?? '');
  // Meters always come from the supplier's bill, so they are never guessed
  const [meters, setMeters] = useState('');
  const rate = useAutoField(lastPur?.rateRs ?? '');
  const shade = useLotColor(state);
  const purchaseTotalPaisa = Math.round((toInt(meters, 100) * toInt(rate.value, 100)) / 100);
  const [paidRs, setPaidRs] = useState('0');
  const [msg, setMsg] = useState<BannerMsg>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const purchases = state.stageDocs.filter((d) => d.docType === 'PUR');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      await mutate((draft) => {
        const res = actions.purchaseClothOrYarn(draft, {
          actorName: user.full_name,
          role: user.role,
          lotCode: lot.value.trim(),
          fabricName: fabric.value.trim(),
          supplierId: supplier.value || suppliers[0]?.id,
          materialType: 'grey_cloth',
          quantity: Math.round(Number(meters) * 100),
          ratePerUnitPaisa: Math.round(Number(rate.value) * 100),
          paidPaisa: Math.round(Number(paidRs || 0) * 100),
          paymentMethod: 'cash',
          date: new Date().toISOString().slice(0, 10),
        });
        shade.applyTo(draft.lots.find((l) => l.id === res.lotId));
        info = t('msgPurchaseCreated', { serial: res.purSerial, roll: res.rollCode, total: formatRs(res.totalCostPaisa) });
      });
      lot.reset();
      shade.reset();
      setMeters('');
      setPaidRs('0');
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleCancel = async (serialNo: string) => {
    const reason = window.prompt(t('fieldCancelReason'));
    if (!reason) return;
    setMsg(null);
    try {
      await mutate((draft) => {
        actions.cancelPurchaseDocument(draft, {
          actorName: user.full_name,
          role: user.role,
          serialNo,
          reason,
        });
      });
      setMsg({ tone: 'ok', text: t('msgDocCancelled', { serial: serialNo }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errCancelBlocked') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navPurchases')} sub={t('purchasesSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleCreate} className="lom-form-grid">
        <FormHint />
        <Field label={t('fieldSupplier')} auto={supplier.isAuto}>
          <select required value={supplier.value} onChange={(e) => supplier.set(e.target.value)} className="lom-input sq-12">
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label={t('fieldFabric')} auto={fabric.isAuto && fabric.value !== ''}>
          <input value={fabric.value} onChange={(e) => fabric.set(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldLot')} auto={lot.isAuto}>
          <input value={lot.value} onChange={(e) => lot.set(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <LotColorFields lc={shade} state={state} />
        <Field label={t('fieldMeters')}>
          <input type="number" min="0.01" step="0.01" value={meters} onChange={(e) => setMeters(e.target.value)} required autoFocus className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldRatePerMeter')} auto={rate.isAuto && rate.value !== ''}>
          <input type="number" min="0.01" step="0.01" value={rate.value} onChange={(e) => rate.set(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldPaidNow')}>
          <input type="number" step="0.01" min="0" value={paidRs} onChange={(e) => setPaidRs(e.target.value)} className="lom-input sq-12" />
        </Field>
        <SaveBar label={t('printTotalPurchase')} value={formatRs(purchaseTotalPaisa)}>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Check size={16} />
            <span>{t('purchaseSaveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card>
        <DataTable
          head={
            <>
              <th>{t('colSerial')}</th>
              <th>{t('fieldDate')}</th>
              <th>{t('colLotSupplier')}</th>
              <th className="num">{t('colQty')}</th>
              <th className="num">{t('colTotal')}</th>
              <th className="num">{t('colActions')}</th>
            </>
          }
        >
          {purchases.map((p) => {
            const lot = state.lots.find((l) => l.id === p.lotId);
            const sup = state.parties.find((x) => x.id === p.partyId)?.name ?? t('fieldSupplier');
            const stamp = p.status === 'cancelled' ? 'CANCELLED' : 'PAID';
            return (
              <Row key={p.id} dim={p.status === 'cancelled'}>
                <td><Num strong>{p.serialNo}</Num></td>
                <td><Num>{p.date}</Num></td>
                <td>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <LotSwatch lot={lot} />
                    <Num>{lot?.lotCode}</Num> · {sup}
                  </span>
                </td>
                <td className="num"><Num>{formatMeters(p.outputQty)}</Num></td>
                <td className="num"><Num strong>{formatRs(p.costPaisa)}</Num></td>
                <td className="num">
                  <div className="lom-row-actions">
                    <SquircleButton
                      variant="glass"
                      size="sm"
                      radius={8}
                      aria-label={`${t('printBtn')} ${p.serialNo}`}
                      onClick={() =>
                        setPrintDoc({
                          title: t('printPurchaseVoucher'),
                          serialNo: p.serialNo,
                          date: p.date,
                          partyName: sup,
                          stamp,
                          items: [{ label: `${lot?.lotCode} · ${lot?.fabricName}`, qty: formatMeters(p.outputQty), rate: '—', amount: formatRs(p.costPaisa) }],
                          totalLabel: t('printTotalPurchase'),
                          totalValue: formatRs(p.costPaisa),
                        })
                      }
                    >
                      <Printer size={12} />
                    </SquircleButton>
                    {p.status === 'active' ? (
                      <SquircleButton variant="glass" size="sm" radius={8} aria-label={`${t('cancelDocBtn')} ${p.serialNo}`} onClick={() => handleCancel(p.serialNo)}>
                        <Ban size={12} />
                      </SquircleButton>
                    ) : null}
                  </div>
                </td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </Page>
  );
}

export function SalesPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const reduced = useReducedMotion();
  const sellableRolls = state.rolls.filter((r) => r.suitsCount > 0 || (r.metersCm > 0 && (r.stage === 'ready_sold' || r.stage === 'pressing' || r.stage === 'grey_cloth')));
  const customers = state.parties.filter((p) => p.partyType === 'wholesaler' || p.partyType === 'shop_customer');

  const party = useAutoField(lastSale(state)?.partyId ?? customers[0]?.id ?? '', (v) => customers.some((c) => c.id === v));
  const channel = useAutoField(channelForParty(customers.find((c) => c.id === party.value)?.partyType));
  const roll = useAutoField(sellableRolls[0]?.id ?? '', (v) => sellableRolls.some((r) => r.id === v));
  const rollId = roll.value;
  const [qty, setQty] = useState('1');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'credit'>('cash');
  const [confirmBelowCost, setConfirmBelowCost] = useState(false);
  const [msg, setMsg] = useState<BannerMsg>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const selectedRoll = sellableRolls.find((r) => r.id === rollId) ?? sellableRolls[0];
  const isSuit = Boolean(selectedRoll && selectedRoll.suitsCount > 0);
  // Staff sell at the shop rate unless the Admin ticked "Can give wholesale rate" for them
  const canWholesale = user.role === 'admin' || user.flags.can_give_wholesale;
  const channelValue: 'shop' | 'wholesale' = canWholesale && channel.value === 'wholesale' ? 'wholesale' : 'shop';
  const isWholesale = channelValue === 'wholesale';
  // Shop rate from the last shop sale; wholesale = that rate minus the owner's wholesale %
  const suggestedRate = suggestedSaleRatePaisa(state, isSuit ? 'suit' : 'cloth', isWholesale ? 'wholesale' : 'shop');
  const rate = useAutoField(suggestedRate !== null ? paisaToInput(suggestedRate) : '');
  // Only the Admin types a rate; staff get the app's price (they can type one only for an item never sold before)
  const rateLocked = user.role !== 'admin' && suggestedRate !== null;
  const rateRs = rate.value;
  const [discountRs, setDiscountRs] = useState('0');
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
  // Paid follows the bill total until the cashier types a different amount
  const paid = useAutoField(paisaToInput(totalPaisa));
  const paidRs = paid.value;

  const handleSaveSale = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (isBelowCost && !confirmBelowCost) {
      setMsg({ tone: 'err', text: t('belowCostWarning') });
      return;
    }
    try {
      let serial = '';
      await mutate((draft) => {
        const res = actions.recordSale(draft, {
          actorName: user.full_name,
          role: user.role,
          channel: channelValue,
          partyId: party.value || customers[0]?.id,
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
      roll.reset();
      rate.reset();
      paid.reset();
      setQty('1');
      setDiscountRs('0');
      setMsg({ tone: 'ok', text: t('msgInvoiceSaved', { serial, total: formatRs(totalPaisa) }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleCancelSale = async (serialNo: string) => {
    const reason = window.prompt(t('fieldCancelReason'));
    if (!reason) return;
    try {
      await mutate((draft) => actions.cancelSaleDocument(draft, { actorName: user.full_name, role: user.role, serialNo, reason }));
      setMsg({ tone: 'ok', text: t('msgSaleCancelled', { serial: serialNo }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navSales')} sub={t('salesSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleSaveSale} className="lom-stack">
        <div className="lom-form-grid">
          <FormHint />
          <Field label={t('fieldCustomer')} auto={party.isAuto}>
            <select required value={party.value} onChange={(e) => { party.set(e.target.value); channel.reset(); rate.reset(); }} className="lom-input sq-12">
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label={t('colChannel')} auto={canWholesale && channel.isAuto}>
            <select
              value={channelValue}
              disabled={!canWholesale}
              onChange={(e) => { channel.set(e.target.value); rate.reset(); }}
              className="lom-input sq-12"
            >
              <option value="shop">{t('channelShop')}</option>
              <option value="wholesale">{t('channelWholesale')}</option>
            </select>
            {!canWholesale ? (
              <span className="lom-field-hint lom-field-hint-lock"><Lock size={12} aria-hidden="true" /> {t('wholesaleLockedHint')}</span>
            ) : null}
          </Field>
          <Field label={t('fieldStockItem')} auto={roll.isAuto}>
            <select required value={rollId} onChange={(e) => { roll.set(e.target.value); rate.reset(); setQty('1'); }} className="lom-input sq-12">
              {sellableRolls.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rollCode} ({r.suitsCount > 0 ? t('unitSuits', { n: r.suitsCount }) : formatMeters(r.metersCm)})
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(isSuit ? 'fieldQtySuitsShort' : 'fieldQtyMetersShort')}>
            {/* Suits are whole pieces (1, 2, 3…); meters allow two decimals and tidy to 0.00 on leaving the box */}
            <input
              type="number"
              min={isSuit ? 1 : 0.01}
              step={isSuit ? 1 : 0.01}
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              onBlur={() => setQty(tidyNumberInput(qty, isSuit ? 0 : 2))}
              autoFocus
              className="lom-input sq-12"
            />
          </Field>
          <Field label={t('fieldRate')} auto={rate.isAuto && rateRs !== '' && !rateLocked}>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={rateRs}
              readOnly={rateLocked}
              aria-readonly={rateLocked}
              onChange={(e) => (rateLocked ? undefined : rate.set(e.target.value))}
              onBlur={() => (rate.isAuto || rateLocked ? undefined : rate.set(tidyNumberInput(rateRs, 2)))}
              className="lom-input sq-12"
            />
            {isWholesale ? <span className="lom-field-hint">{t('wholesaleRateHint', { pct: wholesaleBp(state) / 100 })}</span> : null}
            {rateLocked ? (
              <span className="lom-field-hint lom-field-hint-lock"><Lock size={12} aria-hidden="true" /> {t('rateLockedHint')}</span>
            ) : null}
          </Field>
          {canDiscount ? (
            <Field label={t('fieldDiscount')}>
              <input type="number" step="0.01" min="0" value={discountRs} onChange={(e) => setDiscountRs(e.target.value)} onBlur={() => setDiscountRs(tidyNumberInput(discountRs, 2))} className="lom-input sq-12" />
            </Field>
          ) : null}
          <Field label={t('fieldPayment')}>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'bank' | 'credit')} className="lom-input sq-12">
              <option value="cash">{t('payCash')}</option>
              <option value="bank">{t('payBank')}</option>
              <option value="credit">{t('payCredit')}</option>
            </select>
          </Field>
          {paymentMethod !== 'credit' ? (
            <Field label={t('fieldPaidRs')} auto={paid.isAuto}>
              <input type="number" min="0" step="0.01" value={paidRs} onChange={(e) => paid.set(e.target.value)} className="lom-input sq-12" />
            </Field>
          ) : null}
        </div>

        <AnimatePresence initial={false}>
          {isBelowCost ? (
            <motion.label
              key="below-cost"
              className="sq-12"
              initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={SPRING_FAST}
              style={{ overflow: 'hidden', background: 'var(--status-warn-bg)', color: 'var(--status-warn)', display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', fontSize: '12.5px', fontWeight: 700 }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <input type="checkbox" checked={confirmBelowCost} onChange={(e) => setConfirmBelowCost(e.target.checked)} />
              <span>
                {t('belowCostWarning')} {canSeeCost ? t('costHint', { cost: formatRs(unitCostPaisa) }) : ''}
              </span>
            </motion.label>
          ) : null}
        </AnimatePresence>

        <SaveBar label={t('printInvoiceTotal')} value={<AnimatedNumber value={totalPaisa} formatter={formatRs} />}>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={sellableRolls.length === 0}>
            <ShoppingBag size={16} />
            <span>{t('saleSaveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card>
        <DataTable
          head={
            <>
              <th>{t('colSerial')}</th>
              <th>{t('fieldCustomer')}</th>
              <th>{t('colChannel')}</th>
              <th className="num">{t('colQty')}</th>
              <th className="num">{t('colTotal')}</th>
              <th className="num">{t('colStatus')}</th>
              <th className="num">{t('colActions')}</th>
            </>
          }
        >
          {state.sales.map((s) => {
            const partyName = state.parties.find((p) => p.id === s.partyId)?.name ?? t('fieldCustomer');
            const stamp = saleStamp(s);
            const qtyLabel = s.itemKind === 'suit' ? t('unitSuits', { n: s.quantity }) : formatMeters(s.quantity);
            return (
              <Row key={s.id} dim={s.status === 'cancelled'}>
                <td><Num strong>{s.serialNo}</Num></td>
                <td>{partyName}</td>
                <td>{t(CHANNEL_LABEL[s.channel])}</td>
                <td className="num"><Num>{qtyLabel}</Num></td>
                <td className="num"><Num strong>{formatRs(s.totalPaisa)}</Num></td>
                <td className="num" style={{ fontWeight: 700, fontSize: '11.5px' }}>{t(STAMP_LABEL[stamp])}</td>
                <td className="num">
                  <div className="lom-row-actions">
                    <SquircleButton
                      variant="glass"
                      size="sm"
                      radius={8}
                      aria-label={`${t('printBtn')} ${s.serialNo}`}
                      onClick={() => setPrintDoc(saleToPrintDoc(s, state, t))}
                    >
                      <Printer size={12} />
                    </SquircleButton>
                    {s.status === 'active' ? (
                      <SquircleButton variant="glass" size="sm" radius={8} aria-label={`${t('cancelDocBtn')} ${s.serialNo}`} onClick={() => handleCancelSale(s.serialNo)}>
                        <Ban size={12} />
                      </SquircleButton>
                    ) : null}
                  </div>
                </td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} initialMode="thermal" />
    </Page>
  );
}

export function PartiesPage() {
  const { t } = useI18n();
  const { state, mutate } = useFactoryStore();
  const [name, setName] = useState('');
  const [partyType, setPartyType] = useState<PartyType>('wholesaler');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Faisalabad');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setMsg(null);
    try {
      await mutate((draft) => {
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
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navParties')} sub={t('partiesSub')} actions={<Users size={20} style={{ color: 'var(--brand-green)' }} />} />
      <Banner msg={msg} />

      <Card onSubmit={handleAdd} className="lom-form-grid">
        <Field label={t('fieldPartyName')}>
          <input value={name} onChange={(e) => setName(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldPartyType')}>
          <select value={partyType} onChange={(e) => setPartyType(e.target.value as PartyType)} className="lom-input sq-12">
            {PARTY_TYPES.map((pt) => (
              <option key={pt} value={pt}>{t(PARTY_TYPE_LABEL[pt])}</option>
            ))}
          </select>
        </Field>
        <Field label={t('fieldPhone')}>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" inputMode="tel" className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldCity')}>
          <input value={city} onChange={(e) => setCity(e.target.value)} className="lom-input sq-12" />
        </Field>
        <SaveBar>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Plus size={16} />
            <span>{t('partiesAddBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card>
        <DataTable
          head={
            <>
              <th>{t('colName')}</th>
              <th>{t('colType')}</th>
              <th>{t('fieldCity')}</th>
              <th className="num">{t('colNetBalance')}</th>
            </>
          }
        >
          {state.parties.map((p) => {
            const bal = getAccountBalancePaisa(state, `party:${p.id}`);
            return (
              <Row key={p.id}>
                <td className="strong">{p.name}</td>
                <td>{t(PARTY_TYPE_LABEL[p.partyType])}</td>
                <td>{p.city}</td>
                <td className="num" style={{ fontWeight: 700, color: bal > 0 ? 'var(--status-success)' : bal < 0 ? 'var(--accent-rust)' : 'var(--text-muted)' }}>
                  <Num>{formatRs(Math.abs(bal))}</Num> {bal > 0 ? t('balReceivable') : bal < 0 ? t('balPayable') : ''}
                </td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
    </Page>
  );
}
