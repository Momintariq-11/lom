import { motion, useReducedMotion } from 'framer-motion';
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { SPRING_FAST } from '../../lib/motion';

interface SquircleButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'green' | 'glass' | 'ghost';
  radius?: 8 | 12 | 16 | 24;
  size?: 'sm' | 'md' | 'lg';
}

export function SquircleButton({
  children,
  variant = 'primary',
  radius = 12,
  size = 'md',
  style,
  className = '',
  disabled,
  ...rest
}: SquircleButtonProps) {
  const reduced = useReducedMotion();

  const palette: CSSProperties =
    variant === 'green'
      ? {
          background: 'var(--brand-green)',
          color: 'var(--text-on-dark)',
          border: '1px solid transparent',
        }
      : variant === 'glass'
        ? {
            background: 'var(--glass-fill)',
            color: 'var(--text-strong)',
            border: '1px solid var(--border-default)',
            backdropFilter: 'var(--glass-blur)',
            WebkitBackdropFilter: 'var(--glass-blur)',
            boxShadow: 'var(--glass-inner-edge), var(--shadow-xs)',
          }
        : variant === 'ghost'
          ? {
              background: 'transparent',
              color: 'var(--text-body)',
              border: '1px solid transparent',
            }
          : {
              background: 'var(--text-strong)',
              color: 'var(--text-on-dark)',
              border: '1px solid transparent',
            };

  const padding =
    size === 'sm' ? '4px 12px' : size === 'lg' ? '12px 20px' : '8px 16px';
  const fontSize = size === 'sm' ? '12px' : size === 'lg' ? '14px' : '13px';

  return (
    <motion.button
      whileHover={disabled || reduced ? undefined : { y: -1 }}
      whileTap={disabled || reduced ? undefined : { scale: 0.98 }}
      transition={SPRING_FAST}
      disabled={disabled}
      className={`sq-${radius} ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding,
        fontSize,
        fontWeight: 600,
        fontFamily: 'var(--font-body)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        whiteSpace: 'nowrap',
        ...palette,
        ...style,
      }}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}
