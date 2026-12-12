import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { CSSProperties, FormEventHandler, ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { SPRING_FAST } from '../../lib/motion';

/**
 * Shared building blocks for the Production / Commercial / Accounts / Users screens, so every
 * page gets the Dashboard's squircle cards, spring enter motion and reduced-motion fallback.
 */

const pageVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045 } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: SPRING_FAST },
};

export type BannerMsg = { tone: 'ok' | 'err'; text: string } | null;

/** Page root: staggers its Card descendants in; renders static under prefers-reduced-motion. */
export function Page({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className="lom-page" variants={pageVariants} initial={reduced ? false : 'hidden'} animate="show">
      {children}
    </motion.div>
  );
}

interface CardProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}

/** Solid white 24px squircle card (a <form> when onSubmit is given). Never glass: it holds numbers. */
export function Card({ children, className = '', style, onSubmit }: CardProps) {
  const cls = `solid-card sq-24 lom-card ${className}`.trim();
  return onSubmit ? (
    <motion.form variants={cardVariants} onSubmit={onSubmit} className={cls} style={style}>
      {children}
    </motion.form>
  ) : (
    <motion.div variants={cardVariants} className={cls} style={style}>
      {children}
    </motion.div>
  );
}

export function PageHeader({
  title,
  sub,
  icon,
  actions,
}: {
  title: string;
  sub?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Card className="lom-page-header">
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {icon}
          <h1 className="font-display lom-h1">{title}</h1>
        </div>
        {sub ? <p className="lom-sub">{sub}</p> : null}
      </div>
      {actions ? <div className="lom-actions">{actions}</div> : null}
    </Card>
  );
}

/** Success / error message that slides in; announced to screen readers. */
export function Banner({ msg }: { msg: BannerMsg }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false} mode="wait">
      {msg ? (
        <motion.div
          key={msg.text}
          role={msg.tone === 'err' ? 'alert' : 'status'}
          className={`sq-12 lom-banner lom-banner-${msg.tone}`}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={reduced ? { duration: 0 } : SPRING_FAST}
        >
          {msg.text}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Form field. `auto` marks a value the app filled in for you, until the person changes it. */
export function Field({ label, children, auto = false }: { label: string; children: ReactNode; auto?: boolean }) {
  const { t } = useI18n();
  return (
    <label className="lom-field" data-auto={auto}>
      <span className="lom-field-label">
        <span>{label}</span>
        {auto ? (
          <span className="lom-auto-chip sq-4" title={t('autoHint')}>
            <Sparkles size={10} aria-hidden="true" />
            {t('autoBadge')}
          </span>
        ) : null}
      </span>
      {children}
    </label>
  );
}

/** One-line explanation at the top of a pre-filled form. */
export function FormHint({ text }: { text?: string }) {
  const { t } = useI18n();
  return (
    <p className="lom-form-hint lom-span-all">
      <Sparkles size={14} aria-hidden="true" />
      <span>{text ?? t('formAutoHint')}</span>
    </p>
  );
}

/** Bottom row of a form: the live result on one side, one big Save button on the other. */
export function SaveBar({ label, value, children }: { label?: string; value?: ReactNode; children: ReactNode }) {
  return (
    <div className="lom-savebar lom-span-all">
      {label ? (
        <div aria-live="polite" style={{ minWidth: 0 }}>
          <div className="lom-muted">{label}</div>
          <div className="amount-display lom-savebar-value">{value}</div>
        </div>
      ) : (
        <span />
      )}
      {children}
    </div>
  );
}

/** Dense data table on a solid surface. Put className="num" on numeric th/td to end-align them. */
export function DataTable({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="lom-table-wrap sq-16">
      <table className="lom-table">
        <thead>
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Table row with a quick spring fade-in; `dim` greys out cancelled documents. */
export function Row({ children, dim = false }: { children: ReactNode; dim?: boolean }) {
  const reduced = useReducedMotion();
  return (
    <motion.tr
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: dim ? 0.55 : 1, y: 0 }}
      transition={SPRING_FAST}
    >
      {children}
    </motion.tr>
  );
}

/** Numbers, serials and Rs amounts always read left-to-right, even inside Urdu RTL tables. */
export function Num({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span className="ltr-numerals" style={strong ? { fontWeight: 700 } : undefined}>
      {children}
    </span>
  );
}

/** Liquid-glass segmented toolbar with a spring-sliding active pill. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div variants={cardVariants} role="tablist" aria-label={label} className="liquid-glass sq-16 lom-segmented">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-active={active}
            className="lom-seg-btn"
            onClick={() => onChange(o.id)}
          >
            {active ? (
              <motion.span
                layoutId="lom-segmented-pill"
                className="lom-seg-pill"
                transition={reduced ? { duration: 0 } : SPRING_FAST}
              />
            ) : null}
            <span style={{ position: 'relative' }}>{o.label}</span>
          </button>
        );
      })}
    </motion.div>
  );
}

const tabVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.15, staggerChildren: 0.045 } },
  exit: { opacity: 0, transition: { duration: 0.12 } },
};

/**
 * Cross-fades between tab panels keyed by `id`. It is its own variant parent: Cards mounted after
 * the Page entrance has finished would otherwise inherit `hidden` and never receive `show`.
 */
export function TabPanel({ id, children }: { id: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={id}
        role="tabpanel"
        className="lom-page"
        variants={tabVariants}
        initial={reduced ? false : 'hidden'}
        animate="show"
        exit="exit"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
