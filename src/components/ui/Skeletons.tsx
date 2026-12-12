import { useEffect, useState, type ReactNode } from 'react';
import type { PageId } from '../../config/navigation';

function Bone({
  height,
  width = '100%',
  radius = 8,
}: {
  height: number | string;
  width?: number | string;
  radius?: 4 | 8 | 12 | 16 | 24;
}) {
  return (
    <div
      className={`lom-skeleton sq-${radius}`}
      style={{ height, width, flexShrink: 0 }}
    />
  );
}

/**
 * Full-app skeleton shown after login (>= 600ms minimum so content never flashes)
 * and structured identically to Dashboard + Sidebar + Wallet Stack.
 */
export function DashboardSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Hero + 3 Stacked Metal Card placeholders */}
      <div className="dashboard-hero-grid">
        <div className="solid-card sq-24" style={{ minHeight: '356px', padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
          <Bone height={14} width={180} radius={8} />
          <Bone height={28} width={240} radius={8} />
          <Bone height={56} width={240} radius={12} />
          <div style={{ display: 'flex', gap: '8px' }}>
            <Bone height={36} width={120} radius={12} />
            <Bone height={36} width={120} radius={12} />
          </div>
        </div>
        <div className="solid-card sq-24" style={{ minHeight: '356px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone height={56} radius={16} />
          <Bone height={56} radius={16} />
          <Bone height={188} radius={16} />
        </div>
      </div>

      {/* Stat Cards Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
        <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone height={14} width="60%" radius={8} />
          <Bone height={28} width="75%" radius={8} />
          <Bone height={12} width="85%" radius={8} />
        </div>
        <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone height={14} width="60%" radius={8} />
          <Bone height={28} width="75%" radius={8} />
          <Bone height={12} width="85%" radius={8} />
        </div>
        <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone height={14} width="60%" radius={8} />
          <Bone height={28} width="75%" radius={8} />
          <Bone height={12} width="85%" radius={8} />
        </div>
        <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone height={14} width="60%" radius={8} />
          <Bone height={28} width="75%" radius={8} />
          <Bone height={12} width="85%" radius={8} />
        </div>
      </div>

      {/* Production Board & Table Rows Skeleton */}
      <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Bone height={20} width={220} radius={8} />
        <Bone height={48} radius={12} />
        <Bone height={48} radius={12} />
        <Bone height={48} radius={12} />
      </div>
    </div>
  );
}

type SkeletonVariant = 'form' | 'board' | 'table' | 'tabs';

const VARIANT_BY_PAGE: Partial<Record<PageId, SkeletonVariant>> = {
  production_board: 'board',
  stock: 'table',
  costing: 'table',
  reports: 'tabs',
};

function CardBone({ children }: { children: ReactNode }) {
  return (
    <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {children}
    </div>
  );
}

/**
 * Per-page skeleton shaped like the page it stands in for (board columns, form + table,
 * table-only, or report tabs). Used during the >= 600ms page switch and as the lazy-chunk fallback.
 */
export function PageSkeleton({ variant = 'form' }: { variant?: SkeletonVariant }) {
  return (
    <div className="lom-page" aria-busy="true">
      <div className="solid-card sq-24" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '50%' }}>
          <Bone height={22} width="60%" radius={8} />
          <Bone height={14} width="90%" radius={8} />
        </div>
        <Bone height={36} width={120} radius={12} />
      </div>

      {variant === 'board' ? (
        <div className="lom-board-grid">
          {[0, 1, 2, 3].map((i) => (
            <CardBone key={i}>
              <Bone height={16} width="55%" radius={8} />
              <Bone height={56} radius={12} />
              <Bone height={56} radius={12} />
            </CardBone>
          ))}
        </div>
      ) : null}

      {variant === 'tabs' ? (
        <>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {[96, 112, 128, 112, 136, 120, 72].map((w, i) => (
              <Bone key={i} height={32} width={w} radius={12} />
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            {[0, 1, 2, 3].map((i) => (
              <CardBone key={i}>
                <Bone height={12} width="60%" radius={8} />
                <Bone height={28} width="80%" radius={8} />
              </CardBone>
            ))}
          </div>
        </>
      ) : null}

      {variant === 'form' ? (
        <div className="solid-card sq-24 lom-form-grid" style={{ padding: '16px' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Bone height={12} width="50%" radius={4} />
              <Bone height={40} radius={12} />
            </div>
          ))}
          <Bone height={40} radius={12} />
        </div>
      ) : null}

      {variant !== 'tabs' && variant !== 'board' ? (
        <CardBone>
          <Bone height={32} radius={8} />
          <Bone height={40} radius={8} />
          <Bone height={40} radius={8} />
          <Bone height={40} radius={8} />
        </CardBone>
      ) : null}
    </div>
  );
}

/**
 * Picks the dashboard or the matching per-page skeleton for a page id.
 * With `delayMs`, nothing shows until the wait passes, so fast loads never flash a skeleton.
 */
export function PageSkeletonFor({ page, delayMs = 0 }: { page: PageId; delayMs?: number }) {
  const [visible, setVisible] = useState(delayMs === 0);
  useEffect(() => {
    if (delayMs === 0) return;
    const id = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);
  if (!visible) return null;
  return page === 'dashboard' ? <DashboardSkeleton /> : <PageSkeleton variant={VARIANT_BY_PAGE[page] ?? 'form'} />;
}
