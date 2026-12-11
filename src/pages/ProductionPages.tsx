import { AlertTriangle, ArrowRight, Check, Layers, Package, Printer, Scissors, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { PreviewUser } from '../components/layout/Sidebar';
import { PrintableDocumentModal, type PrintableDocumentData } from '../components/print/PrintableDocumentModal';
import { SquircleButton } from '../components/ui/SquircleButton';
import { useI18n } from '../i18n';
import type { ProductionStage } from '../lib/factoryEngine';
import { useFactoryStore } from '../lib/factoryStore';
import { formatMeters, formatRs } from '../lib/format';

const STAGE_META: { id: ProductionStage; labelKey: 'stageGreyCloth' | 'stageKnitting' | 'stageDyeing' | 'stageReceivedDyeing' | 'stagePressing' | 'stageCutting' | 'stagePackaging' | 'stageReadySold'; color: string }[] = [
  { id: 'grey_cloth', labelKey: 'stageGreyCloth', color: 'var(--stage-grey-cloth)' },
  { id: 'knitting', labelKey: 'stageKnitting', color: 'var(--stage-knitting)' },
  { id: 'dyeing', labelKey: 'stageDyeing', color: 'var(--stage-dyeing)' },
  { id: 'received_dyeing', labelKey: 'stageReceivedDyeing', color: 'var(--stage-received-dyeing)' },
  { id: 'pressing', labelKey: 'stagePressing', color: 'var(--stage-pressing)' },
  { id: 'cutting', labelKey: 'stageCutting', color: 'var(--stage-cutting)' },
  { id: 'packaging', labelKey: 'stagePackaging', color: 'var(--stage-packaging)' },
  { id: 'ready_sold', labelKey: 'stageReadySold', color: 'var(--stage-ready)' },
];

function Banner({ msg }: { msg: { tone: 'ok' | 'err'; text: string } | null }) {
  if (!msg) return null;
  return (
    <div
      className="sq-12"
      style={{
        padding: '10px 14px',
        background: msg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
        color: msg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)',
        fontSize: '13px',
        fontWeight: 600,
      }}
    >
      {msg.text}
    </div>
  );
}

export function ProductionBoardPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navProductionBoard')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          {t('boardSnapshotSub')}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        {STAGE_META.map((st) => {
          const rolls = state.rolls.filter((r) => r.stage === st.id && (r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0));
          return (
            <div
              key={st.id}
              className="solid-card sq-24"
              style={{ padding: '14px', borderTop: `4px solid ${st.color}`, display: 'flex', flexDirection: 'column', gap: '10px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '13.5px' }}>{t(st.labelKey)}</strong>
                <span className="sq-8 ltr-numerals" style={{ padding: '2px 8px', background: 'var(--bg-subtle)', fontSize: '11px', fontWeight: 700 }}>
                  {rolls.length}
                </span>
              </div>

              {rolls.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</div>
              ) : (
                rolls.map((r) => {
                  const lot = state.lots.find((l) => l.id === r.lotId);
                  return (
                    <div
                      key={r.id}
                      className="sq-12"
                      style={{
                        padding: '10px',
                        background: 'var(--bg-subtle)',
                        border: r.repeatFault ? '1.5px solid var(--accent-orange)' : '1px solid var(--border-default)',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                        <span dir="ltr">{lot?.lotCode} · {r.rollCode}</span>
                        {r.repeatFault ? <AlertTriangle size={14} style={{ color: 'var(--accent-orange)' }} /> : null}
                      </div>
                      <div style={{ color: 'var(--text-body)', marginTop: '3px' }}>
                        {r.suitsCount > 0
                          ? `${r.suitsCount} suits`
                          : r.metersCm > 0
                            ? formatMeters(r.metersCm)
                            : `${(r.yarnGrams / 1000).toFixed(1)} kg yarn`}
                        {r.isRemnant ? ' · Remnant' : ''}
                      </div>
                      {canSeeCost ? (
                        <div dir="ltr" style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {formatRs(r.costPaisa)}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function KnittingPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const [supplierId, setSupplierId] = useState(state.parties.find((p) => p.partyType === 'supplier')?.id ?? '');
  const [lotCode, setLotCode] = useState('LOT-042');
  const [fabricName, setFabricName] = useState('Combed Cotton Yarn');
  const [kg, setKg] = useState('250');
  const [rateRs, setRateRs] = useState('950');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const yarnRolls = state.rolls.filter((r) => r.stage === 'knitting' && r.yarnGrams > 0);

  const handleBuyYarn = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      mutate((draft) => {
        const res = actions.purchaseClothOrYarn(draft, {
          actorName: user.full_name,
          role: user.role,
          lotCode: lotCode.trim(),
          fabricName: fabricName.trim(),
          supplierId,
          materialType: 'yarn',
          quantity: Math.round(Number(kg) * 1000),
          ratePerUnitPaisa: Math.round(Number(rateRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.purSerial;
      });
      setMsg({ tone: 'ok', text: `Yarn lot purchased (${serial}).` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navKnitting')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Yarn (kg) in → Grey cloth rolls (m) out, in-house or outside knitter
        </p>
      </div>
      <Banner msg={msg} />

      <form onSubmit={handleBuyYarn} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>{t('fieldLot')}</span>
          <input value={lotCode} onChange={(e) => setLotCode(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Yarn description</span>
          <input value={fabricName} onChange={(e) => setFabricName(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>{t('fieldParty')}</span>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {state.parties.filter((p) => p.partyType === 'supplier').map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Yarn (kg)</span>
          <input type="number" min="1" step="0.5" value={kg} onChange={(e) => setKg(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Rate (Rs/kg)</span>
          <input type="number" min="1" value={rateRs} onChange={(e) => setRateRs(e.target.value)} required className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <SquircleButton type="submit" variant="primary" radius={12}>{t('saveBtn')}</SquircleButton>
      </form>

      <div className="solid-card sq-24" style={{ padding: '18px' }}>
        <h2 className="font-display" style={{ margin: '0 0 10px 0', fontSize: '15px' }}>Yarn Inventory at Knitting</h2>
        {yarnRolls.length === 0 ? (
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No pending yarn in knitting. Buy yarn above or skip straight to Dyeing/Pressing for ready grey cloth.</div>
        ) : (
          yarnRolls.map((r) => (
            <div key={r.id} className="sq-12" style={{ padding: '10px 12px', background: 'var(--bg-subtle)', marginBottom: '8px', display: 'flex', justifyContent: 'space-between' }}>
              <strong>{r.rollCode}</strong>
              <span>{(r.yarnGrams / 1000).toFixed(2)} kg</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function DyeingPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();

  const availableRolls = state.rolls.filter((r) => (r.stage === 'grey_cloth' || r.stage === 'knitting') && r.metersCm > 0);
  const openChallans = state.challans.filter((c) => c.stage === 'dyeing' && (c.status === 'open' || c.status === 'partial'));
  const dyers = state.parties.filter((p) => p.partyType === 'dyer');

  const [rollId, setRollId] = useState(availableRolls[0]?.id ?? '');
  const [dyerId, setDyerId] = useState(dyers[0]?.id ?? '');
  const [sendMeters, setSendMeters] = useState('500');
  const [rateRs, setRateRs] = useState('50');
  const [basis, setBasis] = useState<'sent' | 'received'>('sent');

  const [challanId, setChallanId] = useState(openChallans[0]?.id ?? '');
  const [rcvMeters, setRcvMeters] = useState('350');
  const [repeatFault, setRepeatFault] = useState(false);

  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [printDoc, setPrintDoc] = useState<PrintableDocumentData | null>(null);

  const handleIssue = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      mutate((draft) => {
        const res = actions.issueToDyeing(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: rollId || availableRolls[0]?.id,
          dyerId: dyerId || dyers[0]?.id,
          metersCm: Math.round(Number(sendMeters) * 100),
          ratePerMeterPaisa: Math.round(Number(rateRs) * 100),
          chargeBasis: basis,
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.issSerial;
      });
      setMsg({ tone: 'ok', text: `Issue Challan ${serial} created.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  const handleReceive = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let serial = '';
      mutate((draft) => {
        const res = actions.receiveFromDyeing(draft, {
          actorName: user.full_name,
          role: user.role,
          challanId: challanId || openChallans[0]?.id,
          receivedCm: Math.round(Number(rcvMeters) * 100),
          repeatFault,
          date: new Date().toISOString().slice(0, 10),
        });
        serial = res.rcvSerial;
      });
      setMsg({ tone: 'ok', text: `Receiving Slip ${serial} recorded.` });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navDyeing')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Issue challans (ISS), receive partial/full returns (RCV), track pending meters & repeat faults
        </p>
      </div>
      <Banner msg={msg} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        {/* Issue to Dyeing */}
        <form onSubmit={handleIssue} className="solid-card sq-24" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: '15px' }}>Send to Dyeing (ISS)</h2>
          <select value={rollId} onChange={(e) => setRollId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {availableRolls.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
            ))}
          </select>
          <select value={dyerId} onChange={(e) => setDyerId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {dyers.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <input type="number" min="1" value={sendMeters} onChange={(e) => setSendMeters(e.target.value)} placeholder="Meters" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
            <input type="number" min="1" value={rateRs} onChange={(e) => setRateRs(e.target.value)} placeholder="Rs / m" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          </div>
          <select value={basis} onChange={(e) => setBasis(e.target.value as 'sent' | 'received')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            <option value="sent">{t('basisSentQty')}</option>
            <option value="received">{t('basisReceivedQty')}</option>
          </select>
          <SquircleButton type="submit" variant="primary" radius={12} disabled={availableRolls.length === 0}>
            <ArrowRight size={14} />
            <span>Issue Challan (ISS)</span>
          </SquircleButton>
        </form>

        {/* Receive from Dyeing */}
        <form onSubmit={handleReceive} className="solid-card sq-24" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 className="font-display" style={{ margin: 0, fontSize: '15px' }}>Receive from Dyeing (RCV)</h2>
          <select value={challanId} onChange={(e) => setChallanId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {openChallans.map((c) => {
              const pending = c.sentQty - c.receivedQty;
              return <option key={c.id} value={c.id}>{c.issSerial} · Pending {formatMeters(pending)}</option>;
            })}
          </select>
          <input type="number" min="1" value={rcvMeters} onChange={(e) => setRcvMeters(e.target.value)} placeholder="Received meters" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600 }}>
            <input type="checkbox" checked={repeatFault} onChange={(e) => setRepeatFault(e.target.checked)} />
            <span>Flag repeat fault on this return</span>
          </label>
          <SquircleButton type="submit" variant="green" radius={12} disabled={openChallans.length === 0}>
            <Check size={14} />
            <span>Record Return (RCV)</span>
          </SquircleButton>
        </form>
      </div>

      {/* Pending Challans Table */}
      <div className="solid-card sq-24" style={{ padding: '18px' }}>
        <h2 className="font-display" style={{ margin: '0 0 12px 0', fontSize: '15.5px' }}>Pending at Outside Dyers</h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px', textAlign: 'start' }}>Challan</th>
                <th style={{ padding: '8px', textAlign: 'start' }}>Dyer</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Sent</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Received</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Pending</th>
                <th style={{ padding: '8px', textAlign: 'end' }}>Print</th>
              </tr>
            </thead>
            <tbody>
              {state.challans.map((c) => {
                const dyer = state.parties.find((p) => p.id === c.partyId)?.name ?? 'Dyer';
                const pending = c.sentQty - c.receivedQty;
                return (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                    <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{c.issSerial}</td>
                    <td style={{ padding: '8px' }}>{dyer}</td>
                    <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(c.sentQty)}</td>
                    <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatMeters(c.receivedQty)}</td>
                    <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700, color: pending > 0 ? 'var(--accent-rust)' : 'var(--status-success)' }}>
                      {formatMeters(pending)}
                    </td>
                    <td style={{ padding: '8px', textAlign: 'end' }}>
                      <SquircleButton
                        variant="glass"
                        size="sm"
                        radius={8}
                        onClick={() =>
                          setPrintDoc({
                            title: 'Dyeing Issue Challan',
                            serialNo: c.issSerial,
                            date: c.issueDate,
                            partyName: dyer,
                            items: [{ label: 'Grey cloth sent for dyeing', qty: formatMeters(c.sentQty), rate: formatRs(c.ratePaisa), amount: `${c.chargeBasis} basis` }],
                            totalLabel: 'Pending meters',
                            totalValue: formatMeters(pending),
                          })
                        }
                      >
                        <Printer size={12} />
                      </SquircleButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PrintableDocumentModal doc={printDoc} onClose={() => setPrintDoc(null)} />
    </div>
  );
}

export function PressingPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const candidates = state.rolls.filter((r) => (r.stage === 'received_dyeing' || r.stage === 'grey_cloth') && r.metersCm > 0);
  const [rollId, setRollId] = useState(candidates[0]?.id ?? '');
  const [inputM, setInputM] = useState('900');
  const [outputM, setOutputM] = useState('1000');
  const [costRs, setCostRs] = useState('5000');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const barhotiPreview = Number(outputM || 0) - Number(inputM || 0);
  const barhotiPct = Number(inputM) > 0 ? ((barhotiPreview / Number(inputM)) * 100).toFixed(2) : '0.00';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      mutate((draft) => {
        const res = actions.recordPressing(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: rollId || candidates[0]?.id,
          inputCm: Math.round(Number(inputM) * 100),
          outputCm: Math.round(Number(outputM) * 100),
          pressingCostPaisa: Math.round(Number(costRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        info = `${res.jobSerial}: Barhoti ${res.barhotiCm >= 0 ? '+' : ''}${res.barhotiCm / 100}m (${res.barhotiPct}%) · Cost/m ${formatRs(res.costPerMeterPaisa)}`;
      });
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navPressing')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Enter measured input & output meters (never estimated). Barhoti lowers cost per meter; shrinkage is flagged as waste.
        </p>
      </div>
      <Banner msg={msg} />

      <form onSubmit={handleSubmit} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Roll</span>
          <select value={rollId} onChange={(e) => setRollId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {candidates.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>{t('fieldInputQty')} (m)</span>
          <input type="number" min="1" value={inputM} onChange={(e) => setInputM(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>{t('fieldOutputQty')} (m)</span>
          <input type="number" min="1" value={outputM} onChange={(e) => setOutputM(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Pressing + finishing (Rs)</span>
          <input type="number" min="0" value={costRs} onChange={(e) => setCostRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <div className="sq-12" style={{ padding: '9px 12px', background: barhotiPreview >= 0 ? 'var(--status-success-bg)' : 'var(--status-danger-bg)', color: barhotiPreview >= 0 ? 'var(--status-success)' : 'var(--status-danger)', fontSize: '12.5px', fontWeight: 700 }}>
          {barhotiPreview >= 0 ? `Barhoti +${barhotiPreview}m (${barhotiPct}%)` : `Shrinkage ${barhotiPreview}m (${barhotiPct}%)`}
        </div>
        <SquircleButton type="submit" variant="primary" radius={12} disabled={candidates.length === 0}>
          <Sparkles size={14} />
          <span>Save Pressing (JOB)</span>
        </SquircleButton>
      </form>
    </div>
  );
}

export function CuttingStitchingPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const pressedRolls = state.rolls.filter((r) => (r.stage === 'pressing' || r.stage === 'received_dyeing' || r.stage === 'grey_cloth') && r.metersCm > 0);

  const [rollId, setRollId] = useState(pressedRolls[0]?.id ?? '');
  const [cutMeters, setCutMeters] = useState('200');
  const [metersPerSuit, setMetersPerSuit] = useState('4');
  const [suitsCount, setSuitsCount] = useState('49');
  const [disposition, setDisposition] = useState<'remnant' | 'waste'>('remnant');
  const [stitchCostRs, setStitchCostRs] = useState('300');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const leftoverM = Math.max(0, Number(cutMeters || 0) - Number(suitsCount || 0) * Number(metersPerSuit || 0));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      mutate((draft) => {
        const res = actions.recordCuttingAndStitching(draft, {
          actorName: user.full_name,
          role: user.role,
          rollId: rollId || pressedRolls[0]?.id,
          cutCm: Math.round(Number(cutMeters) * 100),
          cmPerSuit: Math.round(Number(metersPerSuit) * 100),
          suitsCount: Number(suitsCount),
          leftoverDisposition: disposition,
          stitchingCostPerSuitPaisa: Math.round(Number(stitchCostRs) * 100),
          date: new Date().toISOString().slice(0, 10),
        });
        info = `${res.jobSerial}: Produced ${suitsCount} suits (${formatRs(res.unitSuitCostPaisa)}/suit). Uncut cloth stays Open Cloth.`;
      });
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navCutting')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Split a pressed lot between Open Cloth and CP Suits. Leftover meters go to Remnants or Waste. Suits become sellable immediately.
        </p>
      </div>
      <Banner msg={msg} />

      <form onSubmit={handleSubmit} className="solid-card sq-24" style={{ padding: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Pressed Roll</span>
          <select value={rollId} onChange={(e) => setRollId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {pressedRolls.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({formatMeters(r.metersCm)})</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Cut meters (CP)</span>
          <input type="number" min="1" value={cutMeters} onChange={(e) => setCutMeters(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Meters / suit</span>
          <input type="number" min="1" step="0.25" value={metersPerSuit} onChange={(e) => setMetersPerSuit(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Suits produced</span>
          <input type="number" min="1" value={suitsCount} onChange={(e) => setSuitsCount(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Stitching (Rs/suit)</span>
          <input type="number" min="0" value={stitchCostRs} onChange={(e) => setStitchCostRs(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: 600 }}>
          <span>Leftover ({leftoverM} m)</span>
          <select value={disposition} onChange={(e) => setDisposition(e.target.value as 'remnant' | 'waste')} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            <option value="remnant">{t('remnantKeepStock')}</option>
            <option value="waste">{t('remnantMarkWaste')}</option>
          </select>
        </label>
        <SquircleButton type="submit" variant="primary" radius={12} disabled={pressedRolls.length === 0}>
          <Scissors size={14} />
          <span>Save CP & Stitching</span>
        </SquircleButton>
      </form>
    </div>
  );
}

export function PackagingPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state, mutate, actions } = useFactoryStore();
  const suitRolls = state.rolls.filter((r) => r.suitsCount > 0 && r.stage === 'cutting');
  const [rollId, setRollId] = useState(suitRolls[0]?.id ?? '');
  const [suitsCount, setSuitsCount] = useState('50');
  const [costPerSuitRs, setCostPerSuitRs] = useState('40');
  const [selectedMats, setSelectedMats] = useState<string[]>(['Ribbon', 'Shopper bag']);
  const [newMat, setNewMat] = useState('');
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const toggleMat = (m: string) => {
    setSelectedMats((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleAddCustomMat = () => {
    if (!newMat.trim()) return;
    mutate((draft) => {
      if (!draft.packagingMaterials.includes(newMat.trim())) {
        draft.packagingMaterials.push(newMat.trim());
      }
    });
    setNewMat('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      let info = '';
      mutate((draft) => {
        const res = actions.recordPackaging(draft, {
          actorName: user.full_name,
          role: user.role,
          suitsRollId: rollId || suitRolls[0]?.id,
          suitsCount: Number(suitsCount),
          materialCostPerSuitPaisa: Math.round(Number(costPerSuitRs) * 100),
          materialsLabel: selectedMats.join(' + ') || 'Standard packing',
          date: new Date().toISOString().slice(0, 10),
        });
        info = `${res.jobSerial}: Packaged ${suitsCount} suits (+${formatRs(res.totalPackagingPaisa)}).`;
      });
      setMsg({ tone: 'ok', text: info });
    } catch (err) {
      setMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Failed' });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px' }}>
        <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navPackaging')}</h1>
        <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
          Materials-only optional step. Adds packaging material cost per suit to the selected suits.
        </p>
      </div>
      <Banner msg={msg} />

      <form onSubmit={handleSubmit} className="solid-card sq-24" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {state.packagingMaterials.map((m) => (
            <label key={m} className="sq-12" style={{ padding: '6px 12px', background: 'var(--bg-subtle)', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600 }}>
              <input type="checkbox" checked={selectedMats.includes(m)} onChange={() => toggleMat(m)} />
              <span>{m}</span>
            </label>
          ))}
        </div>

        {user.role === 'admin' ? (
          <div style={{ display: 'flex', gap: '8px', maxWidth: '340px' }}>
            <input value={newMat} onChange={(e) => setNewMat(e.target.value)} placeholder="Add custom material..." className="sq-12" style={{ flex: 1, padding: '8px 10px', border: '1px solid var(--border-default)' }} />
            <SquircleButton type="button" variant="glass" size="sm" radius={12} onClick={handleAddCustomMat}>Add</SquircleButton>
          </div>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', alignItems: 'end' }}>
          <select value={rollId} onChange={(e) => setRollId(e.target.value)} className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }}>
            {suitRolls.map((r) => (
              <option key={r.id} value={r.id}>{r.rollCode} ({r.suitsCount} suits)</option>
            ))}
          </select>
          <input type="number" min="1" value={suitsCount} onChange={(e) => setSuitsCount(e.target.value)} placeholder="Suits" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          <input type="number" min="0" value={costPerSuitRs} onChange={(e) => setCostPerSuitRs(e.target.value)} placeholder="Rs / suit" className="sq-12" style={{ padding: '9px 10px', border: '1px solid var(--border-default)' }} />
          <SquircleButton type="submit" variant="primary" radius={12} disabled={suitRolls.length === 0}>
            <Package size={14} />
            <span>Save Packaging</span>
          </SquircleButton>
        </div>
      </form>
    </div>
  );
}

export function StockPage({ user }: { user: PreviewUser }) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  const canSeeCost = user.role === 'admin' || user.flags.can_see_cost_profit;
  const activeRolls = state.rolls.filter((r) => r.metersCm > 0 || r.suitsCount > 0 || r.yarnGrams > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>{t('navStock')}</h1>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Live roll-by-roll inventory: grey cloth, open cloth, stitched suits & remnants
          </p>
        </div>
        <Layers size={20} style={{ color: 'var(--brand-green)' }} />
      </div>

      <div className="solid-card sq-24" style={{ padding: '18px', overflowX: 'auto' }}>
        <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
              <th style={{ padding: '8px', textAlign: 'start' }}>Roll ID</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Lot / Fabric</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Stage</th>
              <th style={{ padding: '8px', textAlign: 'start' }}>Location</th>
              <th style={{ padding: '8px', textAlign: 'end' }}>Qty</th>
              {canSeeCost ? <th style={{ padding: '8px', textAlign: 'end' }}>Stock Value</th> : null}
              <th style={{ padding: '8px', textAlign: 'start' }}>History</th>
            </tr>
          </thead>
          <tbody>
            {activeRolls.map((r) => {
              const lot = state.lots.find((l) => l.id === r.lotId);
              return (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                  <td dir="ltr" style={{ padding: '8px', fontWeight: 700 }}>{r.rollCode}</td>
                  <td style={{ padding: '8px' }}>{lot?.lotCode} · {lot?.fabricName}</td>
                  <td style={{ padding: '8px' }}>{r.stage}{r.isRemnant ? ' (Remnant)' : ''}</td>
                  <td style={{ padding: '8px', color: 'var(--text-body)' }}>{r.location}</td>
                  <td dir="ltr" style={{ padding: '8px', textAlign: 'end', fontWeight: 700 }}>
                    {r.suitsCount > 0 ? `${r.suitsCount} suits` : r.metersCm > 0 ? formatMeters(r.metersCm) : `${r.yarnGrams / 1000} kg`}
                  </td>
                  {canSeeCost ? <td dir="ltr" style={{ padding: '8px', textAlign: 'end' }}>{formatRs(r.costPaisa)}</td> : null}
                  <td style={{ padding: '8px', fontSize: '11.5px', color: 'var(--text-muted)' }}>{r.history[r.history.length - 1]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
