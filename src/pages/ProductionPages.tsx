import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Check, Layers, Package, Printer, Scissors, Sparkles } from 'lucide-react';
import { useState, type CSSProperties, type FormEvent } from 'react';
import type { SignedInUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { Banner, Card, DataTable, Field, FormHint, Num, Page, PageHeader, Row, SaveBar, type BannerMsg } from '../components/ui/PageKit';
import { LotColorFields, LotSwatch, useLotColor } from '../components/ui/LotColor';
import { SquircleButton } from '../components/ui/SquircleButton';
import { STAGES } from '../config/stages';
import { useI18n } from '../i18n';
import { MATERIAL_LABEL, STAGE_LABEL } from '../i18n/labels';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';
import { SPRING_FAST } from '../lib/motion';
import { lastClothPurchase, lastDyeingChallan, nextLotCode, suitsThatFit, toInt, useAutoField } from '../lib/smartDefaults';


export function ProductionBoardPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  const reduced = useReducedMotion();
  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;

  return (
    <Page>
      <PageHeader title={t('navProductionBoard')} sub={t('boardSnapshotSub')} />

      <div className="lom-board-grid">
        {STAGES.map((st) => {
          const rolls = state.rolls.filter((r) => r.stage === st.id && (r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0));
          return (
            // Stage colour shows as two cards stacked behind the white one (like the wallet stack), not a top border
            <div key={st.id} className="lom-stacked-card" style={{ '--stack-color': st.color } as CSSProperties}>
            <Card className="lom-stack" style={{ padding: '16px', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <strong style={{ fontSize: '13.5px' }}>{t(STAGE_LABEL[st.id])}</strong>
                <span className="sq-8 lom-badge" style={{ background: 'var(--bg-subtle)' }}>
                  <Num>{rolls.length}</Num>
                </span>
              </div>

              {rolls.length === 0 ? <div className="lom-muted">—</div> : null}
              {/* Roll cards glide between stage columns as they advance */}
              <AnimatePresence initial={false} mode="popLayout">
                {rolls.map((r) => {
                  const lot = state.lots.find((l) => l.id === r.lotId);
                  return (
                    <motion.div
                      key={r.id}
                      layout={!reduced}
                      initial={reduced ? false : { opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                      transition={SPRING_FAST}
                      className="sq-12"
                      style={{
                        padding: '12px',
                        background: 'var(--bg-subtle)',
                        border: r.repeatFault ? '1.5px solid var(--accent-orange)' : '1px solid var(--border-default)',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontWeight: 700 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <LotSwatch lot={lot} />
                          <Num>{lot?.lotCode} · {r.rollCode}</Num>
                        </span>
                        {r.repeatFault ? (
                          <AlertTriangle size={14} aria-label={t('repeatFaultTag')} style={{ color: 'var(--accent-orange)' }} />
                        ) : null}
                      </div>
                      <div style={{ color: 'var(--text-body)', marginTop: '4px' }}>
                        <Num>
                          {r.suitsCount > 0
                            ? t('unitSuits', { n: r.suitsCount })
                            : r.metersCm > 0
                              ? formatMeters(r.metersCm)
                              : t('unitKgYarn', { n: (r.yarnGrams / 1000).toFixed(1) })}
                        </Num>
                        {r.isRemnant ? ` · ${t('remnantTag')}` : ''}
                      </div>
                      {canSeeCost ? (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          <Num>{formatRs(r.costPaisa)}</Num>
                        </div>
                      ) : null}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </Card>
            </div>
          );
        })}
      </div>
    </Page>
  );
}

export function KnittingPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const suppliers = state.parties.filter((p) => p.partyType === 'supplier');
  const supplier = useAutoField(lastClothPurchase(state)?.supplierId ?? suppliers[0]?.id ?? '', (v) => suppliers.some((p) => p.id === v));
  const lot = useAutoField(nextLotCode(state));
  const shade = useLotColor(state);
  const [fabricName, setFabricName] = useState('Combed Cotton Yarn');
  const [kg, setKg] = useState('250');
  const [rateRs, setRateRs] = useState('950');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const yarnRolls = state.rolls.filter((r) => r.stage === 'knitting' && r.yarnGrams > 0);
  // Same integer formula as the engine: grams x paisa-per-kg / 1000
  const yarnTotalPaisa = Math.round((toInt(kg, 1000) * toInt(rateRs, 100)) / 1000);

  const handleBuyYarn = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      await mutate((draft) => {
        const res = actions.purchaseClothOrYarn(draft, {
          actorName: user.full_name,
          role: user.role,
          lotCode: lot.value.trim(),
          fabricName: fabricName.trim(),
          supplierId: supplier.value,
          materialType: 'yarn',
          quantity: Math.round(Number(kg) * 1000),
          ratePerUnitPaisa: Math.round(Number(rateRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.purSerial;
        shade.applyTo(draft.lots.find((l) => l.id === res.lotId));
      });
      lot.reset();
      shade.reset();
      setMsg({ tone: 'ok', text: t('msgYarnPurchased', { serial }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navKnitting')} sub={t('knittingSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleBuyYarn} className="lom-form-grid">
        <FormHint />
        <Field label={t('fieldLot')} auto={lot.isAuto}>
          <input value={lot.value} onChange={(e) => lot.set(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <LotColorFields lc={shade} state={state} />
        <Field label={t('fieldYarnDesc')}>
          <input value={fabricName} onChange={(e) => setFabricName(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldParty')} auto={supplier.isAuto}>
          <select required value={supplier.value} onChange={(e) => supplier.set(e.target.value)} className="lom-input sq-12">
            {suppliers.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label={t('fieldYarnKg')}>
          <input type="number" min="1" step="0.5" value={kg} onChange={(e) => setKg(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldRatePerKg')}>
          <input type="number" step="0.01" min="0.01" value={rateRs} onChange={(e) => setRateRs(e.target.value)} required className="lom-input sq-12" />
        </Field>
        <SaveBar label={t('colTotal')} value={formatRs(yarnTotalPaisa)}>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg">
            <Check size={16} />
            <span>{t('saveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

      <Card>
        <h2 className="font-display lom-h2">{t('yarnInventoryTitle')}</h2>
        {yarnRolls.length === 0 ? (
          <div className="lom-muted">{t('yarnInventoryEmpty')}</div>
        ) : (
          <div className="lom-stack" style={{ gap: '8px' }}>
            {yarnRolls.map((r) => (
              <div key={r.id} className="sq-12" style={{ padding: '12px', background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <Num strong>{r.rollCode}</Num>
                <Num>{t('unitKg', { n: (r.yarnGrams / 1000).toFixed(2) })}</Num>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Page>
  );
}

export function DyeingPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();

  const availableRolls = state.rolls.filter((r) => (r.stage === 'grey_cloth' || r.stage === 'knitting') && r.metersCm > 0);
  const openChallans = state.challans.filter((c) => c.stage === 'dyeing' && (c.status === 'open' || c.status === 'partial'));
  const dyers = state.parties.filter((p) => p.partyType === 'dyer');

  const lastChallan = lastDyeingChallan(state);
  const roll = useAutoField(availableRolls[0]?.id ?? '', (v) => availableRolls.some((r) => r.id === v));
  const selectedRoll = availableRolls.find((r) => r.id === roll.value);
  const sendMeters = useAutoField(selectedRoll ? String(selectedRoll.metersCm / 100) : '');
  const dyer = useAutoField(lastChallan?.dyerId ?? dyers[0]?.id ?? '', (v) => dyers.some((d) => d.id === v));
  const rate = useAutoField(lastChallan?.rateRs ?? '');
  const basis = useAutoField(lastChallan?.basis ?? 'sent');

  const challan = useAutoField(openChallans[0]?.id ?? '', (v) => openChallans.some((c) => c.id === v));
  const selectedChallan = openChallans.find((c) => c.id === challan.value);
  const rcvMeters = useAutoField(selectedChallan ? String((selectedChallan.sentQty - selectedChallan.receivedQty) / 100) : '');
  const [repeatFault, setRepeatFault] = useState(false);
  const chargeEstPaisa = Math.round((toInt(sendMeters.value, 100) * toInt(rate.value, 100)) / 100);

  const [msg, setMsg] = useState<BannerMsg>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const handleIssue = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      await mutate((draft) => {
        const res = actions.issueToDyeing(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: roll.value || availableRolls[0]?.id,
          dyerId: dyer.value || dyers[0]?.id,
          metersCm: Math.round(Number(sendMeters.value) * 100),
          ratePerMeterPaisa: Math.round(Number(rate.value) * 100),
          chargeBasis: basis.value === 'received' ? 'received' : 'sent',
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.issSerial;
      });
      roll.reset();
      sendMeters.reset();
      setMsg({ tone: 'ok', text: t('msgIssueCreated', { serial }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleReceive = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      await mutate((draft) => {
        const res = actions.receiveFromDyeing(draft, {
          actorName: user.full_name,
          role: user.role,
          challanId: challan.value || openChallans[0]?.id,
          receivedCm: Math.round(Number(rcvMeters.value) * 100),
          repeatFault,
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.rcvSerial;
      });
      challan.reset();
      rcvMeters.reset();
      setRepeatFault(false);
      setMsg({ tone: 'ok', text: t('msgReceiveRecorded', { serial }) });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navDyeing')} sub={t('dyeingSub')} />
      <Banner msg={msg} />

      <div className="lom-split">
        {/* Issue to Dyeing */}
        <Card onSubmit={handleIssue} className="lom-stack">
          <h2 className="font-display lom-h2" style={{ margin: 0 }}>{t('dyeingSendTitle')}</h2>
          <FormHint />
          <Field label={t('fieldRoll')} auto={roll.isAuto}>
            <select required value={roll.value} onChange={(e) => { roll.set(e.target.value); sendMeters.reset(); }} className="lom-input sq-12">
              {availableRolls.map((r) => (
                <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
              ))}
            </select>
          </Field>
          <Field label={t('fieldDyer')} auto={dyer.isAuto}>
            <select required value={dyer.value} onChange={(e) => dyer.set(e.target.value)} className="lom-input sq-12">
              {dyers.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </Field>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
            <Field label={t('fieldMeters')} auto={sendMeters.isAuto}>
              <input type="number" min="1" step="0.01" required value={sendMeters.value} onChange={(e) => sendMeters.set(e.target.value)} className="lom-input sq-12" />
            </Field>
            <Field label={t('fieldRatePerMeter')} auto={rate.isAuto && rate.value !== ''}>
              <input type="number" min="1" step="0.01" required value={rate.value} onChange={(e) => rate.set(e.target.value)} className="lom-input sq-12" />
            </Field>
          </div>
          <Field label={t('fieldChargeBasis')} auto={basis.isAuto}>
            <select value={basis.value} onChange={(e) => basis.set(e.target.value)} className="lom-input sq-12">
              <option value="sent">{t('basisSentQty')}</option>
              <option value="received">{t('basisReceivedQty')}</option>
            </select>
          </Field>
          <SaveBar label={t('dyeingChargeEst')} value={formatRs(chargeEstPaisa)}>
            <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={availableRolls.length === 0}>
              <ArrowRight size={16} className="flip-rtl" />
              <span>{t('dyeingIssueBtn')}</span>
            </SquircleButton>
          </SaveBar>
        </Card>

        {/* Receive from Dyeing */}
        <Card onSubmit={handleReceive} className="lom-stack">
          <h2 className="font-display lom-h2" style={{ margin: 0 }}>{t('dyeingReceiveTitle')}</h2>
          <Field label={t('fieldChallan')} auto={challan.isAuto}>
            <select required value={challan.value} onChange={(e) => { challan.set(e.target.value); rcvMeters.reset(); }} className="lom-input sq-12">
              {openChallans.map((c) => {
                const pending = c.sentQty - c.receivedQty;
                return <option key={c.id} value={c.id}>{c.issSerial} · {t('pendingQty', { qty: formatMeters(pending) })}</option>;
              })}
            </select>
          </Field>
          <Field label={t('fieldReceivedMeters')} auto={rcvMeters.isAuto}>
            <input type="number" min="1" step="0.01" required value={rcvMeters.value} onChange={(e) => rcvMeters.set(e.target.value)} className="lom-input sq-12" />
          </Field>
          <label className="lom-chip sq-12">
            <input type="checkbox" checked={repeatFault} onChange={(e) => setRepeatFault(e.target.checked)} />
            <span>{t('flagRepeatFault')}</span>
          </label>
          <SaveBar>
            <SquircleButton type="submit" variant="green" radius={12} size="lg" disabled={openChallans.length === 0}>
              <Check size={16} />
              <span>{t('dyeingRecordBtn')}</span>
            </SquircleButton>
          </SaveBar>
        </Card>
      </div>

      {/* Pending Challans Table */}
      <Card>
        <h2 className="font-display lom-h2">{t('pendingDyersTitle')}</h2>
        <DataTable
          head={
            <>
              <th>{t('fieldChallan')}</th>
              <th>{t('fieldDyer')}</th>
              <th className="num">{t('colSent')}</th>
              <th className="num">{t('colReceived')}</th>
              <th className="num">{t('colPending')}</th>
              <th className="num">{t('printBtn')}</th>
            </>
          }
        >
          {state.challans.map((c) => {
            const dyer = state.parties.find((p) => p.id === c.partyId)?.name ?? t('fieldDyer');
            const pending = c.sentQty - c.receivedQty;
            return (
              <Row key={c.id}>
                <td><Num strong>{c.issSerial}</Num></td>
                <td>{dyer}</td>
                <td className="num"><Num>{formatMeters(c.sentQty)}</Num></td>
                <td className="num"><Num>{formatMeters(c.receivedQty)}</Num></td>
                <td className="num" style={{ fontWeight: 700, color: pending > 0 ? 'var(--accent-rust)' : 'var(--status-success)' }}>
                  <Num>{formatMeters(pending)}</Num>
                </td>
                <td className="num">
                  <SquircleButton
                    variant="glass"
                    size="sm"
                    radius={8}
                    aria-label={`${t('printBtn')} ${c.issSerial}`}
                    onClick={() =>
                      setPrintDoc({
                        title: t('printDyeingChallan'),
                        serialNo: c.issSerial,
                        date: c.issueDate,
                        partyName: dyer,
                        items: [
                          {
                            label: t('printGreySentLine'),
                            qty: formatMeters(c.sentQty),
                            rate: formatRs(c.ratePaisa),
                            amount: t(c.chargeBasis === 'received' ? 'basisReceivedQty' : 'basisSentQty'),
                          },
                        ],
                        totalLabel: t('printPendingMeters'),
                        totalValue: formatMeters(pending),
                      })
                    }
                  >
                    <Printer size={12} />
                  </SquircleButton>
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

export function PressingPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const candidates = state.rolls.filter((r) => (r.stage === 'received_dyeing' || r.stage === 'grey_cloth') && r.metersCm > 0);
  const roll = useAutoField(candidates[0]?.id ?? '', (v) => candidates.some((r) => r.id === v));
  const selectedRoll = candidates.find((r) => r.id === roll.value);
  const inputM = useAutoField(selectedRoll ? String(selectedRoll.metersCm / 100) : '');
  // Output is never pre-filled: it must be measured on the floor
  const [outputM, setOutputM] = useState('');
  const [costRs, setCostRs] = useState('5000');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const barhotiPreview = Number(outputM || 0) - Number(inputM.value || 0);
  const barhotiPct = Number(inputM.value) > 0 ? ((barhotiPreview / Number(inputM.value)) * 100).toFixed(2) : '0.00';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      await mutate((draft) => {
        const res = actions.recordPressing(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: roll.value || candidates[0]?.id,
          inputCm: Math.round(Number(inputM.value) * 100),
          outputCm: Math.round(Number(outputM) * 100),
          pressingCostPaisa: Math.round(Number(costRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        info = t('msgPressingSaved', {
          serial: res.jobSerial,
          m: `${res.barhotiCm >= 0 ? '+' : ''}${res.barhotiCm / 100}`,
          pct: res.barhotiPct,
          cost: formatRs(res.costPerMeterPaisa),
        });
      });
      roll.reset();
      inputM.reset();
      setOutputM('');
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navPressing')} sub={t('pressingSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleSubmit} className="lom-form-grid">
        <FormHint />
        <Field label={t('fieldRoll')} auto={roll.isAuto}>
          <select required value={roll.value} onChange={(e) => { roll.set(e.target.value); inputM.reset(); }} className="lom-input sq-12">
            {candidates.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
            ))}
          </select>
        </Field>
        <Field label={t('fieldInputMeters')} auto={inputM.isAuto}>
          <input type="number" min="1" step="0.01" required value={inputM.value} onChange={(e) => inputM.set(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldOutputMeters')}>
          <input type="number" min="1" step="0.01" required autoFocus value={outputM} onChange={(e) => setOutputM(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldPressingCost')}>
          <input type="number" step="0.01" min="0" value={costRs} onChange={(e) => setCostRs(e.target.value)} className="lom-input sq-12" />
        </Field>
        <SaveBar
          label={outputM ? t('barhotiGainLabel') : undefined}
          value={
            <span style={{ color: barhotiPreview >= 0 ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '18px' }}>
              {barhotiPreview >= 0
                ? t('barhotiPreviewGain', { m: barhotiPreview, pct: barhotiPct })
                : t('barhotiPreviewLoss', { m: barhotiPreview, pct: barhotiPct })}
            </span>
          }
        >
          <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={candidates.length === 0}>
            <Sparkles size={16} />
            <span>{t('pressingSaveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>
    </Page>
  );
}

export function CuttingStitchingPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const pressedRolls = state.rolls.filter((r) => (r.stage === 'pressing' || r.stage === 'received_dyeing' || r.stage === 'grey_cloth') && r.metersCm > 0);

  const roll = useAutoField(pressedRolls[0]?.id ?? '', (v) => pressedRolls.some((r) => r.id === v));
  const selectedRoll = pressedRolls.find((r) => r.id === roll.value);
  const cutMetersField = useAutoField(selectedRoll ? String(selectedRoll.metersCm / 100) : '');
  const cutMeters = cutMetersField.value;
  const [metersPerSuit, setMetersPerSuit] = useState('4');
  const suitsField = useAutoField(String(suitsThatFit(cutMeters, metersPerSuit)));
  const suitsCount = suitsField.value;
  const [disposition, setDisposition] = useState<'remnant' | 'waste'>('remnant');
  const [stitchCostRs, setStitchCostRs] = useState('300');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const leftoverM = Math.max(0, Number(cutMeters || 0) - Number(suitsCount || 0) * Number(metersPerSuit || 0));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      await mutate((draft) => {
        const res = actions.recordCuttingAndStitching(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: roll.value || pressedRolls[0]?.id,
          cutCm: Math.round(Number(cutMeters) * 100),
          cmPerSuit: Math.round(Number(metersPerSuit) * 100),
          suitsCount: Number(suitsCount),
          leftoverDisposition: disposition,
          stitchingCostPerSuitPaisa: Math.round(Number(stitchCostRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        info = t('msgCuttingSaved', { serial: res.jobSerial, n: suitsCount, cost: formatRs(res.unitSuitCostPaisa) });
      });
      roll.reset();
      cutMetersField.reset();
      suitsField.reset();
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navCutting')} sub={t('cuttingSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleSubmit} className="lom-form-grid">
        <FormHint />
        <Field label={t('fieldPressedRoll')} auto={roll.isAuto}>
          <select required value={roll.value} onChange={(e) => { roll.set(e.target.value); cutMetersField.reset(); suitsField.reset(); }} className="lom-input sq-12">
            {pressedRolls.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
            ))}
          </select>
        </Field>
        <Field label={t('fieldCutMeters')} auto={cutMetersField.isAuto}>
          <input type="number" min="1" step="0.01" required value={cutMeters} onChange={(e) => cutMetersField.set(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldMetersPerSuit')}>
          <input type="number" min="0.25" step="0.25" required value={metersPerSuit} onChange={(e) => setMetersPerSuit(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldSuitsProduced')} auto={suitsField.isAuto}>
          <input type="number" min="1" required value={suitsCount} onChange={(e) => suitsField.set(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldStitchRate')}>
          <input type="number" step="0.01" min="0" value={stitchCostRs} onChange={(e) => setStitchCostRs(e.target.value)} className="lom-input sq-12" />
        </Field>
        <Field label={t('fieldLeftover', { m: leftoverM })}>
          <select value={disposition} onChange={(e) => setDisposition(e.target.value as 'remnant' | 'waste')} className="lom-input sq-12">
            <option value="remnant">{t('remnantKeepStock')}</option>
            <option value="waste">{t('remnantMarkWaste')}</option>
          </select>
        </Field>
        <SaveBar label={t('fieldSuitsProduced')} value={t('cuttingSummary', { n: suitsCount || 0, m: leftoverM })}>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={pressedRolls.length === 0}>
            <Scissors size={16} />
            <span>{t('cuttingSaveBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>
    </Page>
  );
}

export function PackagingPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const suitRolls = state.rolls.filter((r) => r.suitsCount > 0 && r.stage === 'cutting');
  const roll = useAutoField(suitRolls[0]?.id ?? '', (v) => suitRolls.some((r) => r.id === v));
  const selectedRoll = suitRolls.find((r) => r.id === roll.value);
  const suitsField = useAutoField(selectedRoll ? String(selectedRoll.suitsCount) : '');
  const suitsCount = suitsField.value;
  const [costPerSuitRs, setCostPerSuitRs] = useState('40');
  const [selectedMats, setSelectedMats] = useState<string[]>(['Ribbon', 'Shopper bag', 'Cloth bag', 'Outer bag']);
  const [newMat, setNewMat] = useState('');
  const [msg, setMsg] = useState<BannerMsg>(null);

  const toggleMat = (m: string) => {
    setSelectedMats((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleAddCustomMat = async () => {
    const trimmed = newMat.trim();
    if (!trimmed) return;
    setMsg(null);
    try {
      await mutate((draft) => {
        if (!draft.packagingMaterials.includes(trimmed)) {
          draft.packagingMaterials.push(trimmed);
        }
      });
      setSelectedMats((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
      setNewMat('');
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      await mutate((draft) => {
        const res = actions.recordPackaging(draft, {
          actorName: user.full_name,
          role: user.role,
          suitsRollId: roll.value || suitRolls[0]?.id,
          suitsCount: Number(suitsCount),
          materialCostPerSuitPaisa: Math.round(Number(costPerSuitRs) * 100),
          materialsLabel: selectedMats.join(' + ') || 'Standard packing',
          date: new Date().toISOString().slice(0, 10),
        });
        info = t('msgPackagingSaved', { serial: res.jobSerial, n: suitsCount, cost: formatRs(res.totalPackagingPaisa) });
      });
      roll.reset();
      suitsField.reset();
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errGeneric') });
    }
  };

  return (
    <Page>
      <PageHeader title={t('navPackaging')} sub={t('packagingSub')} />
      <Banner msg={msg} />

      <Card onSubmit={handleSubmit} className="lom-stack" style={{ gap: '16px' }}>
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <legend className="lom-field" style={{ padding: 0, marginBottom: '8px' }}>{t('packagingMaterialsTitle')}</legend>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {state.packagingMaterials.map((m) => {
              const key = MATERIAL_LABEL[m];
              return (
                <label key={m} className="lom-chip sq-12">
                  <input type="checkbox" checked={selectedMats.includes(m)} onChange={() => toggleMat(m)} />
                  <span>{key ? t(key) : m}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {user.role === 'admin' ? (
          <div style={{ display: 'flex', gap: '8px', maxWidth: '360px' }}>
            <input
              value={newMat}
              onChange={(e) => setNewMat(e.target.value)}
              placeholder={t('addCustomMatPlaceholder')}
              aria-label={t('matCustomOther')}
              className="lom-input sq-12"
              style={{ flex: 1 }}
            />
            <SquircleButton type="button" variant="glass" size="sm" radius={12} onClick={handleAddCustomMat}>{t('addBtn')}</SquircleButton>
          </div>
        ) : null}

        <div className="lom-form-grid">
          <FormHint />
          <Field label={t('fieldRoll')} auto={roll.isAuto}>
            <select required value={roll.value} onChange={(e) => { roll.set(e.target.value); suitsField.reset(); }} className="lom-input sq-12">
              {suitRolls.map((r) => (
                <option key={r.id} value={r.id}>{r.rollCode} ({t('unitSuits', { n: r.suitsCount })})</option>
              ))}
            </select>
          </Field>
          <Field label={t('fieldSuits')} auto={suitsField.isAuto}>
            <input type="number" min="1" required value={suitsCount} onChange={(e) => suitsField.set(e.target.value)} className="lom-input sq-12" />
          </Field>
          <Field label={t('fieldRatePerSuit')}>
            <input type="number" step="0.01" min="0" value={costPerSuitRs} onChange={(e) => setCostPerSuitRs(e.target.value)} className="lom-input sq-12" />
          </Field>
          <SaveBar
            label={`${t('packagingTotal')} (${suitsCount || 0} × Rs ${costPerSuitRs || 0})`}
            value={formatRs(toInt(suitsCount, 1) * toInt(costPerSuitRs, 100))}
          >
            <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={suitRolls.length === 0}>
              <Package size={16} />
              <span>{t('packagingSaveBtn')}</span>
            </SquircleButton>
          </SaveBar>
        </div>
      </Card>
    </Page>
  );
}

export function StockPage({ user }: { user: SignedInUser }) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;
  const activeRolls = state.rolls.filter((r) => r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0);

  return (
    <Page>
      <PageHeader title={t('navStock')} sub={t('stockSub')} actions={<Layers size={20} style={{ color: 'var(--brand-green)' }} />} />

      <Card>
        <DataTable
          head={
            <>
              <th>{t('fieldRollId')}</th>
              <th>{t('colLotFabric')}</th>
              <th>{t('colStage')}</th>
              <th>{t('colLocation')}</th>
              <th className="num">{t('colQty')}</th>
              {canSeeCost ? <th className="num">{t('colStockValue')}</th> : null}
              <th>{t('colHistory')}</th>
            </>
          }
        >
          {activeRolls.map((r) => {
            const lot = state.lots.find((l) => l.id === r.lotId);
            return (
              <Row key={r.id}>
                <td><Num strong>{r.rollCode}</Num></td>
                <td>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <LotSwatch lot={lot} />
                    <Num>{lot?.lotCode}</Num> · {lot?.fabricName}
                  </span>
                </td>
                <td>{t(STAGE_LABEL[r.stage])}{r.isRemnant ? ` (${t('remnantTag')})` : ''}</td>
                <td style={{ color: 'var(--text-body)' }}>{r.location}</td>
                <td className="num">
                  <Num strong>
                    {r.suitsCount > 0 ? t('unitSuits', { n: r.suitsCount }) : r.metersCm > 0 ? formatMeters(r.metersCm) : t('unitKg', { n: r.yarnGrams / 1000 })}
                  </Num>
                </td>
                {canSeeCost ? <td className="num"><Num>{formatRs(r.costPaisa)}</Num></td> : null}
                <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{r.history[r.history.length - 1]}</td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
    </Page>
  );
}
