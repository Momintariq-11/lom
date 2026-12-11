import { Printer, X } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { LomLogo } from '../brand/LomLogo';
import { SolviqxCredit } from '../brand/SolviqxCredit';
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

interface PrintableDocumentModalProps {
  doc: PrintableDocumentData | null;
  onClose: () => void;
}

export function PrintableDocumentModal({ doc, onClose }: PrintableDocumentModalProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<'a4' | 'thermal'>('a4');

  if (!doc) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'var(--bg-dim)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <GlassSurface radius={24} style={{ width: '100%', maxWidth: mode === 'a4' ? '720px' : '380px', padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '6px' }}>
            <SquircleButton variant={mode === 'a4' ? 'primary' : 'glass'} size="sm" radius={12} onClick={() => setMode('a4')}>
              {t('printA4Btn')}
            </SquircleButton>
            <SquircleButton variant={mode === 'thermal' ? 'primary' : 'glass'} size="sm" radius={12} onClick={() => setMode('thermal')}>
              {t('printThermalBtn')}
            </SquircleButton>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <SquircleButton variant="green" size="sm" radius={12} onClick={() => window.print()}>
              <Printer size={14} />
              <span>Print / PDF</span>
            </SquircleButton>
            <button
              type="button"
              onClick={onClose}
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Paper-style black-and-white friendly printout */}
        <div
          id="lom-printable-sheet"
          className="sq-16"
          style={{
            background: '#FFFFFF',
            color: '#161614',
            padding: mode === 'a4' ? '28px' : '16px',
            border: '1px solid var(--border-default)',
            fontFamily: mode === 'thermal' ? 'monospace' : 'var(--font-body)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #161614', paddingBottom: '12px', marginBottom: '14px' }}>
            <div>
              <LomLogo variant="print" height={mode === 'a4' ? 30 : 22} />
              <div style={{ fontSize: '12px', marginTop: '4px', color: '#5C5B56' }}>
                {doc.title}
              </div>
            </div>
            <div style={{ textAlign: 'end' }}>
              <div dir="ltr" style={{ fontWeight: 800, fontSize: '15px' }}>{doc.serialNo}</div>
              <div dir="ltr" style={{ fontSize: '12px', color: '#5C5B56' }}>{doc.date}</div>
              {doc.stamp ? (
                <span
                  style={{
                    display: 'inline-block',
                    marginTop: '6px',
                    padding: '2px 8px',
                    border: '1.5px solid #161614',
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                  }}
                >
                  {doc.stamp}
                </span>
              ) : null}
            </div>
          </div>

          <div style={{ fontSize: '13px', marginBottom: '12px' }}>
            <strong>Party:</strong> {doc.partyName}
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px', marginBottom: '14px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #161614' }}>
                <th style={{ padding: '6px 4px', textAlign: 'start' }}>Item</th>
                <th style={{ padding: '6px 4px', textAlign: 'end' }}>Qty</th>
                <th style={{ padding: '6px 4px', textAlign: 'end' }}>Rate</th>
                <th style={{ padding: '6px 4px', textAlign: 'end' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {doc.items.map((item, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #E2DFD7' }}>
                  <td style={{ padding: '6px 4px' }}>{item.label}</td>
                  <td dir="ltr" style={{ padding: '6px 4px', textAlign: 'end' }}>{item.qty}</td>
                  <td dir="ltr" style={{ padding: '6px 4px', textAlign: 'end' }}>{item.rate}</td>
                  <td dir="ltr" style={{ padding: '6px 4px', textAlign: 'end', fontWeight: 600 }}>{item.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '2px solid #161614', paddingTop: '10px', fontWeight: 800, fontSize: '15px' }}>
            <span>{doc.totalLabel}</span>
            <span dir="ltr">{doc.totalValue}</span>
          </div>

          {doc.notes ? (
            <div style={{ marginTop: '10px', fontSize: '12px', color: '#5C5B56' }}>
              Notes: {doc.notes}
            </div>
          ) : null}

          <div style={{ marginTop: '20px', paddingTop: '10px', borderTop: '1px dashed #6E6C66', display: 'flex', justifyContent: 'center' }}>
            <SolviqxCredit variant="print" align="center" />
          </div>
        </div>
      </GlassSurface>
    </div>
  );
}
