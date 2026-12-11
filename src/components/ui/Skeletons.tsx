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

/**
 * Per-page skeleton for Production, Commercial, and Accounts pages (>= 600ms load transition).
 */
export function PageSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="solid-card sq-24" style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '50%' }}>
          <Bone height={22} width="60%" radius={8} />
          <Bone height={14} width="90%" radius={8} />
        </div>
        <Bone height={36} width={140} radius={12} />
      </div>
      <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Bone height={32} radius={8} />
        <Bone height={40} radius={8} />
        <Bone height={40} radius={8} />
        <Bone height={40} radius={8} />
      </div>
    </div>
  );
}
