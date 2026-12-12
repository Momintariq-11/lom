import solviqxWordmarkColor from '../../assets/brand/solviqx-wordmark.png';
import solviqxWordmarkPrint from '../../assets/brand/solviqx-wordmark-print.png';

interface SolviqxCreditProps {
  variant?: 'default' | 'print';
  align?: 'start' | 'end' | 'center';
}

/**
 * Displays ONLY on Login screen, bottom of Sidebar, and Printout footers.
 * Aligned strictly by bottom/descender line so "Engineered by" and "SOLVIQX" share one level lockup.
 */
export function SolviqxCredit({ variant = 'default', align = 'start' }: SolviqxCreditProps) {
  const isPrint = variant === 'print';
  const wordmarkSrc = isPrint ? solviqxWordmarkPrint : solviqxWordmarkColor;

  return (
    <span
      dir="ltr"
      style={{
        display: 'inline-flex',
        alignItems: 'flex-end',
        justifyContent:
          align === 'end' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
        gap: '5px',
        fontSize: '11px',
        lineHeight: '11px',
        fontWeight: 500,
        color: isPrint ? 'var(--text-strong)' : 'var(--text-muted)',
        whiteSpace: 'nowrap',
      }}
    >
      {/* Set in Orbitron to match the SOLVIQX wordmark (same lockup as printed receipts) */}
      <span className="lom-orbitron" style={{ display: 'inline-block' }}>Engineered by</span>
      {isPrint ? (
        <img
          src={wordmarkSrc}
          alt="SOLVIQX"
          draggable={false}
          style={{
            height: '9.5px',
            width: 'auto',
            display: 'block',
          }}
        />
      ) : (
        <a
          href="https://solviqx.com"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="solviqx-site-link"
          title="solviqx.com"
          style={{
            display: 'inline-flex',
            alignItems: 'flex-end',
            textDecoration: 'none',
            padding: 0,
          }}
        >
          <img
            src={wordmarkSrc}
            alt="SOLVIQX"
            draggable={false}
            style={{
              height: '9.5px',
              width: 'auto',
              display: 'block',
            }}
          />
        </a>
      )}
    </span>
  );
}
