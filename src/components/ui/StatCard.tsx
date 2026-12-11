import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { SPRING_FAST } from '../../lib/motion';

interface StatCardProps {
  title: string;
  value: ReactNode;
  subtitle: string;
  icon: ReactNode;
  toneBg?: string;
  toneColor?: string;
  valueColor?: string;
  onClick?: () => void;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  toneBg = 'var(--bg-subtle)',
  toneColor = 'var(--text-strong)',
  valueColor = 'var(--text-strong)',
  onClick,
}: StatCardProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      whileHover={reduced ? undefined : { y: -2 }}
      transition={SPRING_FAST}
      onClick={onClick}
      className="solid-card sq-24"
      style={{
        padding: '16px',
        cursor: onClick ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-body)' }}>{title}</span>
        <span
          className="sq-8"
          style={{
            width: '32px',
            height: '32px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: toneBg,
            color: toneColor,
            flexShrink: 0,
          }}
        >
          {icon}
        </span>
      </div>

      <div>
        <div
          className="amount-display"
          style={{
            fontSize: '26px',
            lineHeight: 1.12,
            fontWeight: 400,
            color: valueColor,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>{subtitle}</div>
      </div>
    </motion.div>
  );
}
