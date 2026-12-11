import type { CSSProperties, ReactNode } from 'react';

interface GlassSurfaceProps {
  children: ReactNode;
  radius?: 12 | 16 | 24 | 32;
  className?: string;
  style?: CSSProperties;
}

export function GlassSurface({
  children,
  radius = 24,
  className = '',
  style,
}: GlassSurfaceProps) {
  return (
    <div
      className={`liquid-glass sq-${radius} ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}
