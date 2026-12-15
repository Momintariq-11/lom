import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FileText, Printer, ReceiptText, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
// Logos are embedded as data URLs (same brand PNGs, untouched) so a printout or PDF can never show a broken image
import lomLogoColor from '../../assets/brand/lom-logo.png?inline';
import lomLogoPrint from '../../assets/brand/lom-logo-print.png?inline';
import solviqxColor from '../../assets/brand/solviqx-wordmark.png?inline';
import solviqxPrint from '../../assets/brand/solviqx-wordmark-print.png?inline';
import { useI18n } from '../../i18n';
import { STAMP_LABEL } from '../../i18n/labels';
import { useFactoryStore } from '../../lib/factoryStore';
import { SPRING_FAST } from '../../lib/motion';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';

export interface PrintableLineItem {
  label: string;
  qty: string;
  rate: string;
  amount: string;
}

export interface PrintableDocumentData {
  title: string;
  serialNo: string;
  date: string;
  partyName: string;
  stamp?: 'PAID' | 'PART PAID' | 'UNPAID' | 'CANCELLED';
  items: PrintableLineItem[];
  totalLabel: string;
  totalValue: string;
  notes?: string;
}

type PrintMode = 'thermal' | 'a4';

interface PrintableDocumentModalProps {
  doc: PrintableDocumentData | null;
  onClose: () => void;
  /** Sale receipts open as a thermal slip; challans, ledgers and reports as A4. */
  initialMode?: PrintMode;
}

/** "2026-12-12" -> "12 Dec 2026"; anything else is shown as given. */
export function formatDocDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

const PX_TO_MM = 25.4 / 96;

export function PrintableDocumentModal({ doc, onClose, initialMode = 'a4' }: PrintableDocumentModalProps) {
  const { t } = useI18n();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<PrintMode>(initialMode);
  const [sheetHeightMm, setSheetHeightMm] = useState(200);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Each time a document opens, start in the mode its caller asked for
  useEffect(() => {
    if (doc) setMode(initialMode);
  }, [doc, initialMode]);

  useEffect(() => {
    if (!doc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, onClose]);

  // A thermal roll has no fixed length: size the printed page to the receipt itself
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!el || mode !== 'thermal') return;
    const measure = () => setSheetHeightMm(Math.ceil(el.offsetHeight * PX_TO_MM) + 2);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode, doc]);

  const handlePrint = useCallback(async () => {
    const imgs = Array.from(sheetRef.current?.querySelectorAll('img') ?? []);
    await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))));
    window.print();
  }, []);

  // The security policy blocks inline CSS text, so the paper size is added as a rule instead
  useLayoutEffect(() => {
    if (!doc) return;
    const style = document.createElement('style');
    document.head.append(style);
    style.sheet?.insertRule(
      mode === 'thermal'
        ? `@page { size: 80mm ${sheetHeightMm}mm; margin: 0; }`
        : '@page { size: A4 portrait; margin: 14mm; }',
    );
    return () => style.remove();
  }, [doc, mode, sheetHeightMm]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {doc ? (
        <motion.div
          key="lom-print"
          className="lom-print-portal"
          role="dialog"
          aria-modal="true"
          aria-label={doc.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.15 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="lom-print-dialog"
            initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={SPRING_FAST}
          >
            {/* Toolbar: Liquid Glass, never printed */}
            <GlassSurface radius={24} className="lom-print-chrome" style={{ padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <div role="tablist" aria-label={t('printBtn')} className="lom-capsule sq-16">
                {(
                  [
                    ['thermal', t('printThermalBtn'), ReceiptText],
                    ['a4', t('printA4Btn'), FileText],
                  ] as const
                ).map(([id, label, Icon]) => {
                  const active = mode === id;
                  return (
                    <button key={id} type="button" role="tab" aria-selected={active} data-active={active} className="lom-capsule-btn" onClick={() => setMode(id)}>
                      {active ? (
                        <motion.span layoutId="lom-print-mode-pill" className="lom-capsule-pill" transition={reduced ? { duration: 0 } : SPRING_FAST} />
                      ) : null}
                      <Icon size={16} style={{ position: 'relative' }} aria-hidden="true" />
                      <span style={{ position: 'relative' }}>{label}</span>
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <SquircleButton variant="green" radius={16} onClick={() => void handlePrint()} style={{ minHeight: '40px' }}>
                  <Printer size={16} />
                  <span>{t('printPdfBtn')}</span>
                </SquircleButton>
                <button type="button" onClick={onClose} aria-label={t('closeBtn')} className="lom-icon-btn sq-16">
                  <X size={18} />
                </button>
              </div>
            </GlassSurface>

            {mode === 'thermal' ? (
              <div className="lom-print-stage">
                {/* Small receipt printer the slip feeds out of (screen only) */}
                <div className="lom-printer-body sq-24 lom-print-chrome" aria-hidden="true">
                  <span className="lom-printer-led" />
                  <span className="lom-printer-slot sq-4" />
                </div>
                <div className="lom-paper-feed">
                  <motion.div
                    key={`${doc.serialNo}-thermal`}
                    initial={reduced ? false : { y: '-100%' }}
                    animate={{ y: 0 }}
                    transition={reduced ? { duration: 0 } : { duration: 1.3, ease: [0.25, 0.1, 0.25, 1] }}
                  >
                    <ThermalReceipt doc={doc} sheetRef={sheetRef} />
                  </motion.div>
                </div>
              </div>
            ) : (
              <motion.div
                key={`${doc.serialNo}-a4`}
                className="lom-print-stage"
                initial={reduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SPRING_FAST}
              >
                <A4Document doc={doc} sheetRef={sheetRef} />
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

interface SheetProps {
  doc: PrintableDocumentData;
  sheetRef: React.RefObject<HTMLDivElement | null>;
}

/** "Engineered by" set in Orbitron beside the SOLVIQX wordmark image, bottom-aligned as one lockup. */
function SolviqxFooter({ color }: { color: boolean }) {
  return (
    <div className="lom-doc-credit" dir="ltr">
      <span className="lom-orbitron">Engineered by</span>
      <img src={color ? solviqxColor : solviqxPrint} alt="SOLVIQX" draggable={false} />
    </div>
  );
}

function Stamp({ stamp, date }: { stamp: NonNullable<PrintableDocumentData['stamp']>; date: string }) {
  const { t } = useI18n();
  return (
    <span className={`lom-doc-stamp sq-8 ${stamp === 'CANCELLED' ? 'is-cancelled' : ''}`}>
      {t(STAMP_LABEL[stamp])} · <span className="ltr-numerals">{formatDocDate(date)}</span>
    </span>
  );
}

/** 80 mm thermal slip: logo, company, serial & date, items, total, stamp, credit. */
function ThermalReceipt({ doc, sheetRef }: SheetProps) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  return (
    <div id="lom-printable-sheet" ref={sheetRef} className="lom-receipt">
      <div className="lom-receipt-head">
        <img src={lomLogoPrint} alt="LOM" className="lom-receipt-logo" draggable={false} />
        <div className="lom-receipt-company">{state.companyName}</div>
        <div className="lom-receipt-muted">{state.companyAddress}</div>
        <div className="lom-receipt-muted ltr-numerals">{state.companyPhone}</div>
      </div>

      <div className="lom-receipt-rule" />
      <div className="lom-receipt-title">{doc.title}</div>
      <div className="lom-receipt-row">
        <span>{t('printNoLabel')}</span>
        <strong className="ltr-numerals">{doc.serialNo}</strong>
      </div>
      <div className="lom-receipt-row">
        <span>{t('fieldDate')}</span>
        <span className="ltr-numerals">{formatDocDate(doc.date)}</span>
      </div>
      <div className="lom-receipt-row">
        <span>{t('fieldParty')}</span>
        <span style={{ textAlign: 'end' }}>{doc.partyName}</span>
      </div>

      <div className="lom-receipt-rule" />
      {doc.items.map((item, idx) => (
        <div key={idx} className="lom-receipt-item">
          <div className="lom-receipt-item-label">{item.label}</div>
          <div className="lom-receipt-row">
            <span className="ltr-numerals lom-receipt-muted">
              {item.qty}
              {item.rate && item.rate !== '—' ? ` × ${item.rate}` : ''}
            </span>
            <span className="ltr-numerals">{item.amount}</span>
          </div>
        </div>
      ))}

      <div className="lom-receipt-rule" />
      <div className="lom-receipt-row lom-receipt-total">
        <span>{doc.totalLabel}</span>
        <span className="ltr-numerals">{doc.totalValue}</span>
      </div>
      {doc.stamp ? (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
          <Stamp stamp={doc.stamp} date={doc.date} />
        </div>
      ) : null}
      {doc.notes ? <div className="lom-receipt-muted" style={{ marginTop: '8px' }}>{doc.notes}</div> : null}

      <div className="lom-receipt-rule" />
      <div className="lom-receipt-thanks">{t('printThanks')}</div>
      <SolviqxFooter color={false} />
    </div>
  );
}

/** A4 portrait invoice / voucher on a single page. */
function A4Document({ doc, sheetRef }: SheetProps) {
  const { t } = useI18n();
  const { state } = useFactoryStore();
  return (
    <div id="lom-printable-sheet" ref={sheetRef} className="lom-a4">
      <header className="lom-a4-head">
        <div>
          <img src={lomLogoColor} alt="LOM" className="lom-a4-logo" draggable={false} />
          <div className="lom-a4-company">{state.companyName}</div>
          <div className="lom-receipt-muted">{state.companyAddress}</div>
          <div className="lom-receipt-muted ltr-numerals">{state.companyPhone}</div>
        </div>
        <div className="lom-a4-meta">
          <div className="lom-a4-title">{doc.title}</div>
          <div className="lom-receipt-row">
            <span>{t('printNoLabel')}</span>
            <strong className="ltr-numerals">{doc.serialNo}</strong>
          </div>
          <div className="lom-receipt-row">
            <span>{t('fieldDate')}</span>
            <span className="ltr-numerals">{formatDocDate(doc.date)}</span>
          </div>
        </div>
      </header>

      <div className="lom-a4-party">
        <span className="lom-receipt-muted">{t('fieldParty')}</span>
        <strong>{doc.partyName}</strong>
      </div>

      <table className="lom-a4-table">
        <thead>
          <tr>
            <th style={{ width: '32px' }}>#</th>
            <th>{t('fieldItem')}</th>
            <th className="num">{t('colQty')}</th>
            <th className="num">{t('fieldRate')}</th>
            <th className="num">{t('colAmount')}</th>
          </tr>
        </thead>
        <tbody>
          {doc.items.map((item, idx) => (
            <tr key={idx}>
              <td className="ltr-numerals">{idx + 1}</td>
              <td>{item.label}</td>
              <td className="num"><span className="ltr-numerals">{item.qty}</span></td>
              <td className="num"><span className="ltr-numerals">{item.rate}</span></td>
              <td className="num"><strong className="ltr-numerals">{item.amount}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="lom-a4-total-row">
        <div>{doc.stamp ? <Stamp stamp={doc.stamp} date={doc.date} /> : null}</div>
        <div className="lom-a4-total">
          <span>{doc.totalLabel}</span>
          <strong className="ltr-numerals">{doc.totalValue}</strong>
        </div>
      </div>

      {doc.notes ? (
        <p className="lom-receipt-muted" style={{ marginTop: '16px' }}>
          {t('printNotesLabel')} {doc.notes}
        </p>
      ) : null}

      <footer className="lom-a4-foot">
        <span className="lom-receipt-muted">{t('printThanks')}</span>
        <SolviqxFooter color />
      </footer>
    </div>
  );
}
