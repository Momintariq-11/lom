import { Check, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NAV_ITEMS, type PageId } from '../config/navigation';
import { useI18n } from '../i18n';
import {
  ALL_PERMISSION_PAGES,
  apiRequest,
  isApiConfigured,
  type AuditLogRecord,
  type PagePermissionRow,
  type ProfileRecord,
} from '../lib/api';
import { SquircleButton } from '../components/ui/SquircleButton';

const SAMPLE_PROFILES: ProfileRecord[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    email: 'admin@lom.pk',
    full_name: 'Hamza Noor',
    role: 'admin',
    preferred_language: 'en',
    is_active: true,
    must_change_password: false,
    can_see_cost_profit: true,
    can_give_discounts: true,
    can_see_ledgers: true,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    email: 'staff@lom.pk',
    full_name: 'Tariq Mahmood',
    role: 'employee',
    preferred_language: 'ur',
    is_active: true,
    must_change_password: true,
    can_see_cost_profit: false,
    can_give_discounts: false,
    can_see_ledgers: false,
  },
];

const DEFAULT_STAFF_PERMS: PagePermissionRow[] = ALL_PERMISSION_PAGES.map((page_key) => ({
  page_key,
  can_view: ['dashboard', 'production_board', 'stock', 'sales', 'parties'].includes(page_key),
  can_add: page_key === 'sales',
  can_edit: false,
  can_cancel: false,
}));

const SAMPLE_AUDIT_LOGS: AuditLogRecord[] = [
  {
    id: 1,
    actor_id: '11111111-1111-4111-8111-111111111102',
    actor_name: 'Tariq Mahmood',
    action: 'added',
    table_name: 'sales',
    record_id: 'SAL-0018',
    serial_no: 'SAL-0018',
    reason: 'Shop sale · 50 suits @ Rs 1,900',
    before_data: null,
    after_data: { total: 'Rs 95,000', channel: 'Shop' },
    created_at: '2026-12-11T11:20:00Z',
  },
  {
    id: 2,
    actor_id: '11111111-1111-4111-8111-111111111102',
    actor_name: 'Tariq Mahmood',
    action: 'edited',
    table_name: 'sales',
    record_id: 'SAL-0017',
    serial_no: 'SAL-0017',
    reason: 'Corrected wholesale suit rate',
    before_data: { rate: 'Rs 1,550', total: 'Rs 310,000' },
    after_data: { rate: 'Rs 1,600', total: 'Rs 320,000' },
    created_at: '2026-12-11T10:42:00Z',
  },
  {
    id: 3,
    actor_id: '11111111-1111-4111-8111-111111111102',
    actor_name: 'Tariq Mahmood',
    action: 'cancelled',
    table_name: 'sales',
    record_id: 'SAL-0016',
    serial_no: 'SAL-0016',
    reason: 'Duplicate invoice entered for Al-Fatah Cloth',
    before_data: { total: 'Rs 48,000', status: 'Active' },
    after_data: { total: 'Rs 48,000', status: 'Cancelled' },
    created_at: '2026-12-11T09:50:00Z',
  },
];

function formatAuditDiff(before?: Record<string, unknown> | null, after?: Record<string, unknown> | null): string {
  if (!before && !after) return '—';
  if (!before && after) {
    return Object.entries(after)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(' · ');
  }
  const keys = Array.from(new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]));
  const parts = keys
    .filter((k) => String(before?.[k] ?? '') !== String(after?.[k] ?? ''))
    .map((k) => `${k}: ${String(before?.[k] ?? '—')} → ${String(after?.[k] ?? '—')}`);
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function UsersAccessPage() {
  const { t } = useI18n();
  const apiLive = isApiConfigured();

  const [profiles, setProfiles] = useState<ProfileRecord[]>(SAMPLE_PROFILES);
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_PROFILES[1].id);
  const [permsByUser, setPermsByUser] = useState<Record<string, PagePermissionRow[]>>({
    [SAMPLE_PROFILES[1].id]: DEFAULT_STAFF_PERMS,
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(SAMPLE_AUDIT_LOGS);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!apiLive) return;
    let active = true;

    const loadAll = async () => {
      try {
        const [usersRes, logsRes] = await Promise.all([
          apiRequest<{ users: ProfileRecord[] }>('/api/users'),
          apiRequest<{ logs: AuditLogRecord[] }>('/api/audit-logs'),
        ]);
        if (!active) return;
        if (usersRes.users.length > 0) {
          setProfiles(usersRes.users);
          const firstEmp = usersRes.users.find((p) => p.role === 'employee') ?? usersRes.users[0];
          setSelectedId((cur) => (usersRes.users.some((p) => p.id === cur) ? cur : firstEmp.id));
          const grouped: Record<string, PagePermissionRow[]> = {};
          for (const u of usersRes.users) {
            grouped[u.id] = u.permissions ?? [];
          }
          setPermsByUser(grouped);
        }
        setAuditLogs(
          logsRes.logs.map((row) => ({
            ...row,
            before_data: typeof row.before_data === 'string' ? JSON.parse(row.before_data) : row.before_data,
            after_data: typeof row.after_data === 'string' ? JSON.parse(row.after_data) : row.after_data,
          })),
        );
      } catch {
        // Keep current view state on transient network error
      }
    };

    void loadAll();
    const timer = window.setInterval(() => void loadAll(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [apiLive]);

  const selectedProfile = profiles.find((p) => p.id === selectedId) ?? profiles[0];
  const currentPerms: PagePermissionRow[] = ALL_PERMISSION_PAGES.map((page_key) => {
    const existing = permsByUser[selectedProfile?.id ?? '']?.find((p) => p.page_key === page_key);
    return existing ?? { page_key, can_view: false, can_add: false, can_edit: false, can_cancel: false };
  });

  const updateSelectedFlag = (
    key: 'is_active' | 'can_see_cost_profit' | 'can_give_discounts' | 'can_see_ledgers',
    value: boolean,
  ) => {
    if (!selectedProfile) return;
    setProfiles((prev) => prev.map((p) => (p.id === selectedProfile.id ? { ...p, [key]: value } : p)));
  };

  const togglePermCell = (pageKey: PageId, field: 'can_view' | 'can_add' | 'can_edit' | 'can_cancel') => {
    if (!selectedProfile || selectedProfile.role === 'admin') return;
    const updated = currentPerms.map((row) =>
      row.page_key === pageKey ? { ...row, [field]: !row[field] } : row,
    );
    setPermsByUser((prev) => ({ ...prev, [selectedProfile.id]: updated }));
  };

  const handleSavePermissions = async () => {
    if (!selectedProfile) return;
    setStatusMsg(null);
    setSaving(true);

    if (apiLive) {
      try {
        await apiRequest(`/api/users/${selectedProfile.id}/permissions`, {
          method: 'PUT',
          body: JSON.stringify({
            is_active: selectedProfile.is_active,
            can_see_cost_profit: selectedProfile.can_see_cost_profit,
            can_give_discounts: selectedProfile.can_give_discounts,
            can_see_ledgers: selectedProfile.can_see_ledgers,
            permissions: currentPerms,
          }),
        });
        setSaving(false);
      } catch (err) {
        setSaving(false);
        setStatusMsg({ tone: 'err', text: err instanceof Error ? err.message : 'Save failed' });
        return;
      }
    } else {
      setSaving(false);
      setAuditLogs((prev) => [
        {
          id: Date.now(),
          actor_id: '11111111-1111-4111-8111-111111111101',
          actor_name: 'Hamza Noor',
          action: 'edited',
          table_name: 'profiles',
          record_id: selectedProfile.email,
          serial_no: '',
          reason: 'Updated access permissions',
          before_data: { user: selectedProfile.full_name },
          after_data: {
            active: selectedProfile.is_active,
            cost: selectedProfile.can_see_cost_profit,
            ledgers: selectedProfile.can_see_ledgers,
          },
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    setStatusMsg({ tone: 'ok', text: `${selectedProfile.full_name} — saved.` });
  };

  const activeCount = profiles.filter((p) => p.is_active).length;

  const actionStyle = (action: string) => {
    const lower = action.toLowerCase();
    if (lower.includes('cancel')) {
      return { bg: 'var(--status-danger-bg)', color: 'var(--status-danger)', label: t('auditActionCancelled') };
    }
    if (lower.includes('add') || lower.includes('create')) {
      return { bg: 'var(--status-success-bg)', color: 'var(--status-success)', label: t('auditActionAdded') };
    }
    return { bg: 'var(--status-info-bg)', color: 'var(--status-info)', label: t('auditActionEdited') };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header card: View-only user roster count (developer provisions users in DB) */}
      <div
        className="solid-card sq-24"
        style={{
          padding: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} style={{ color: 'var(--brand-green)' }} />
            <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>
              {t('usersPageTitle')}
            </h1>
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            {t('usersPageSub')}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            className="sq-12 ltr-numerals"
            style={{
              padding: '6px 12px',
              background: 'var(--status-success-bg)',
              color: 'var(--status-success)',
              fontSize: '12.5px',
              fontWeight: 700,
            }}
          >
            {activeCount} / {profiles.length} active
          </span>
          <span
            className="sq-12"
            style={{
              padding: '6px 12px',
              background: 'var(--bg-subtle)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {t('usersManagedByDevNote')}
          </span>
        </div>
      </div>

      {statusMsg ? (
        <div
          className="sq-12"
          style={{
            padding: '10px 14px',
            background: statusMsg.tone === 'ok' ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
            color: statusMsg.tone === 'ok' ? 'var(--status-success)' : 'var(--status-danger)',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          {statusMsg.text}
        </div>
      ) : null}

      {/* Main 2-column grid: Staff List + Permission Matrix */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
        {/* Staff accounts */}
        <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {profiles.map((p) => {
            const active = p.id === selectedProfile?.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className="sq-16"
                style={{
                  textAlign: 'start',
                  padding: '12px 14px',
                  border: active ? '1.5px solid var(--brand-green)' : '1px solid var(--border-default)',
                  background: active ? 'var(--bg-subtle)' : 'var(--bg-card)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-strong)' }}>{p.full_name}</div>
                  <div dir="ltr" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {p.email}
                  </div>
                </div>
                <span
                  className="sq-8"
                  style={{
                    padding: '4px 8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: p.role === 'admin' ? 'var(--status-success-bg)' : 'var(--status-info-bg)',
                    color: p.role === 'admin' ? 'var(--status-success)' : 'var(--status-info)',
                  }}
                >
                  {p.role === 'admin' ? t('roleAdmin') : t('roleEmployee')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Permission Matrix */}
        {selectedProfile ? (
          <div className="solid-card sq-24" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', gridColumn: 'span 2' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <h2 className="font-display" style={{ margin: 0, fontSize: '16px' }}>
                  {selectedProfile.full_name}
                </h2>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{selectedProfile.email}</div>
              </div>

              {selectedProfile.role !== 'admin' ? (
                <SquircleButton variant="primary" radius={12} onClick={handleSavePermissions} disabled={saving}>
                  <Check size={14} />
                  <span>{saving ? '...' : t('saveBtn')}</span>
                </SquircleButton>
              ) : null}
            </div>

            {/* Sensitivity Switches */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {(
                [
                  ['is_active', t('staffActiveLabel')],
                  ['can_see_cost_profit', t('permCostProfit')],
                  ['can_give_discounts', t('permDiscounts')],
                  ['can_see_ledgers', t('permLedgers')],
                ] as const
              ).map(([flagKey, label]) => (
                <label
                  key={flagKey}
                  className="sq-12"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 12px',
                    background: 'var(--bg-subtle)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: selectedProfile.role === 'admin' ? 'not-allowed' : 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedProfile[flagKey]}
                    disabled={selectedProfile.role === 'admin'}
                    onChange={(e) => updateSelectedFlag(flagKey, e.target.checked)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Per-page View/Add/Edit/Cancel table */}
            <div style={{ overflowX: 'auto' }}>
              <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)', textAlign: 'start' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('permScreenCol')}</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>{t('permView')}</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>{t('permAdd')}</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>{t('permEdit')}</th>
                    <th style={{ padding: '8px 10px', textAlign: 'center' }}>{t('permCancel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {currentPerms.map((row) => {
                    const nav = NAV_ITEMS.find((n) => n.id === row.page_key);
                    const isAdmin = selectedProfile.role === 'admin';
                    return (
                      <tr key={row.page_key} style={{ borderBottom: '1px solid var(--border-default)' }}>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>
                          {nav ? t(nav.labelKey) : row.page_key}
                        </td>
                        {(['can_view', 'can_add', 'can_edit', 'can_cancel'] as const).map((col) => (
                          <td key={col} style={{ padding: '8px 10px', textAlign: 'center' }}>
                            <input
                              type="checkbox"
                              checked={isAdmin ? true : row[col]}
                              disabled={isAdmin}
                              onChange={() => togglePermCell(row.page_key, col)}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>

      {/* Admin-only Audit Log: tracks Added, Edited (Previous -> New), and Cancelled (with reason) */}
      <div className="solid-card sq-24" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <h2 className="font-display" style={{ margin: 0, fontSize: '16px' }}>
            {t('auditLogTitle')}
          </h2>
          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            {t('auditLogSub')}
          </p>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="ltr-numerals" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-default)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditAction')}</th>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditActor')}</th>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditTarget')}</th>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditBeforeAfterCol')}</th>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditReasonCol')}</th>
                <th style={{ padding: '8px 10px', textAlign: 'start' }}>{t('auditTime')}</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => {
                const badge = actionStyle(log.action);
                return (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                    <td style={{ padding: '8px 10px' }}>
                      <span
                        className="sq-8"
                        style={{
                          padding: '3px 8px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: badge.bg,
                          color: badge.color,
                        }}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: '8px 10px', fontWeight: 600 }}>{log.actor_name}</td>
                    <td dir="ltr" style={{ padding: '8px 10px', fontWeight: 600 }}>
                      {log.serial_no || log.record_id || log.table_name}
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-body)' }}>
                      {formatAuditDiff(log.before_data, log.after_data)}
                    </td>
                    <td style={{ padding: '8px 10px', color: 'var(--text-body)' }}>
                      {log.reason || '—'}
                    </td>
                    <td dir="ltr" style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
