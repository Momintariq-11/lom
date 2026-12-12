import { Check, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Banner, Card, DataTable, Num, Page, PageHeader, Row, type BannerMsg } from '../components/ui/PageKit';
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
import { loadPreviewPermissions, savePreviewPermissions } from '../lib/previewPermissions';

const SAMPLE_PROFILES: ProfileRecord[] = [
  {
    id: 'usr-admin-1',
    email: 'hamza.noor@lomtextile.pk',
    full_name: 'Hamza Noor',
    role: 'admin',
    preferred_language: 'en',
    is_active: true,
    must_change_password: false,
    can_see_cost_profit: true,
    can_give_discounts: true,
    can_see_ledgers: true,
    can_give_wholesale: true,
  },
  {
    id: 'usr-emp-1',
    email: 'bilal.cashier@lomtextile.pk',
    full_name: 'Bilal Tariq',
    role: 'employee',
    preferred_language: 'ur',
    is_active: true,
    must_change_password: true,
    can_see_cost_profit: false,
    can_give_discounts: false,
    can_see_ledgers: false,
    can_give_wholesale: false,
  },
];

// Preview mode: start from the Admin's last saved ticks for each person
const withSavedFlags = (p: ProfileRecord): ProfileRecord => (p.role === 'admin' ? p : { ...p, ...loadPreviewPermissions(p.id) });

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
    actor_id: 'usr-emp-1',
    actor_name: 'Bilal Tariq',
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
    actor_id: 'usr-emp-1',
    actor_name: 'Bilal Tariq',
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
    actor_id: 'usr-emp-1',
    actor_name: 'Bilal Tariq',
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

  const [profiles, setProfiles] = useState<ProfileRecord[]>(() => SAMPLE_PROFILES.map(withSavedFlags));
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_PROFILES[1].id);
  const [permsByUser, setPermsByUser] = useState<Record<string, PagePermissionRow[]>>({
    [SAMPLE_PROFILES[1].id]: DEFAULT_STAFF_PERMS,
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(SAMPLE_AUDIT_LOGS);
  const [statusMsg, setStatusMsg] = useState<BannerMsg>(null);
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
    key: 'is_active' | 'can_see_cost_profit' | 'can_give_discounts' | 'can_see_ledgers' | 'can_give_wholesale',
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
            can_give_wholesale: Boolean(selectedProfile.can_give_wholesale),
            permissions: currentPerms,
          }),
        });
        setSaving(false);
      } catch (err) {
        setSaving(false);
        setStatusMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errSaveFailed') });
        return;
      }
    } else {
      setSaving(false);
      savePreviewPermissions(selectedProfile.id, {
        is_active: selectedProfile.is_active,
        can_see_cost_profit: selectedProfile.can_see_cost_profit,
        can_give_discounts: selectedProfile.can_give_discounts,
        can_see_ledgers: selectedProfile.can_see_ledgers,
        can_give_wholesale: Boolean(selectedProfile.can_give_wholesale),
      });
      setAuditLogs((prev) => [
        {
          id: Date.now(),
          actor_id: 'usr-admin-1',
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
            wholesale: Boolean(selectedProfile.can_give_wholesale),
          },
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    setStatusMsg({ tone: 'ok', text: t('msgUserSaved', { name: selectedProfile.full_name }) });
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
    <Page>
      {/* Header: view-only roster count (developer provisions users in DB) */}
      <PageHeader
        title={t('usersPageTitle')}
        sub={t('usersPageSub')}
        icon={<ShieldCheck size={18} style={{ color: 'var(--brand-green)' }} />}
        actions={
          <>
            <span className="sq-12 lom-badge" style={{ padding: '8px 12px', fontSize: '12.5px', background: 'var(--status-success-bg)', color: 'var(--status-success)' }}>
              {t('usersActiveCount', { active: activeCount, total: profiles.length })}
            </span>
            <span className="sq-12 lom-muted" style={{ padding: '8px 12px', background: 'var(--bg-subtle)', fontWeight: 600 }}>
              {t('usersManagedByDevNote')}
            </span>
          </>
        }
      />

      <Banner msg={statusMsg} />

      {/* Staff list + permission matrix (stacks at <= 960px) */}
      <div className="lom-users-grid">
        <Card className="lom-stack" style={{ padding: '16px' }}>
          <h2 className="font-display lom-h2" style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>{t('usersListLabel')}</h2>
          {profiles.map((p) => {
            const active = p.id === selectedProfile?.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(p.id)}
                className="sq-16 lom-select-card"
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-strong)' }}>{p.full_name}</div>
                  <div className="lom-muted" style={{ fontSize: '12px' }}>
                    <Num>{p.email}</Num>
                  </div>
                </div>
                <span
                  className="sq-8 lom-badge"
                  style={{
                    background: p.role === 'admin' ? 'var(--status-success-bg)' : 'var(--status-info-bg)',
                    color: p.role === 'admin' ? 'var(--status-success)' : 'var(--status-info)',
                  }}
                >
                  {p.role === 'admin' ? t('roleAdmin') : t('roleEmployee')}
                </span>
              </button>
            );
          })}
        </Card>

        {selectedProfile ? (
          <Card className="lom-stack" style={{ padding: '16px', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <h2 className="font-display" style={{ margin: 0, fontSize: '16px' }}>
                  {selectedProfile.full_name}
                </h2>
                <div className="lom-muted" style={{ fontSize: '12px' }}><Num>{selectedProfile.email}</Num></div>
              </div>

              {selectedProfile.role !== 'admin' ? (
                <SquircleButton variant="primary" radius={12} onClick={handleSavePermissions} disabled={saving}>
                  <Check size={14} />
                  <span>{saving ? t('savingBtn') : t('saveBtn')}</span>
                </SquircleButton>
              ) : null}
            </div>

            {/* Sensitivity switches */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {(
                [
                  ['is_active', t('staffActiveLabel')],
                  ['can_see_cost_profit', t('permCostProfit')],
                  ['can_give_discounts', t('permDiscounts')],
                  ['can_see_ledgers', t('permLedgers')],
                  ['can_give_wholesale', t('permWholesale')],
                ] as const
              ).map(([flagKey, label]) => (
                <label
                  key={flagKey}
                  className="lom-chip sq-12"
                  style={{ cursor: selectedProfile.role === 'admin' ? 'not-allowed' : 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(selectedProfile[flagKey])}
                    disabled={selectedProfile.role === 'admin'}
                    onChange={(e) => updateSelectedFlag(flagKey, e.target.checked)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Per-page View / Add / Edit / Cancel matrix */}
            <DataTable
              head={
                <>
                  <th>{t('permScreenCol')}</th>
                  <th style={{ textAlign: 'center' }}>{t('permView')}</th>
                  <th style={{ textAlign: 'center' }}>{t('permAdd')}</th>
                  <th style={{ textAlign: 'center' }}>{t('permEdit')}</th>
                  <th style={{ textAlign: 'center' }}>{t('permCancel')}</th>
                </>
              }
            >
              {currentPerms.map((row) => {
                const nav = NAV_ITEMS.find((n) => n.id === row.page_key);
                const isAdmin = selectedProfile.role === 'admin';
                const screen = nav ? t(nav.labelKey) : row.page_key;
                return (
                  <tr key={row.page_key}>
                    <td style={{ fontWeight: 600 }}>{screen}</td>
                    {(['can_view', 'can_add', 'can_edit', 'can_cancel'] as const).map((col) => (
                      <td key={col} style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          aria-label={`${screen} · ${t(col === 'can_view' ? 'permView' : col === 'can_add' ? 'permAdd' : col === 'can_edit' ? 'permEdit' : 'permCancel')}`}
                          checked={isAdmin ? true : row[col]}
                          disabled={isAdmin}
                          onChange={() => togglePermCell(row.page_key, col)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </DataTable>
          </Card>
        ) : null}
      </div>

      {/* Admin-only audit log: Added, Edited (previous -> new), Cancelled (with reason) */}
      <Card className="lom-stack">
        <div>
          <h2 className="font-display" style={{ margin: 0, fontSize: '16px' }}>
            {t('auditLogTitle')}
          </h2>
          <p className="lom-sub" style={{ fontSize: '12px' }}>{t('auditLogSub')}</p>
        </div>

        <DataTable
          head={
            <>
              <th>{t('auditAction')}</th>
              <th>{t('auditActor')}</th>
              <th>{t('auditTarget')}</th>
              <th>{t('auditBeforeAfterCol')}</th>
              <th>{t('auditReasonCol')}</th>
              <th>{t('auditTime')}</th>
            </>
          }
        >
          {auditLogs.map((log) => {
            const badge = actionStyle(log.action);
            return (
              <Row key={log.id}>
                <td>
                  <span className="sq-8 lom-badge" style={{ background: badge.bg, color: badge.color }}>
                    {badge.label}
                  </span>
                </td>
                <td style={{ fontWeight: 600 }}>{log.actor_name}</td>
                <td><Num strong>{log.serial_no || log.record_id || log.table_name}</Num></td>
                <td style={{ color: 'var(--text-body)' }}>{formatAuditDiff(log.before_data, log.after_data)}</td>
                <td style={{ color: 'var(--text-body)' }}>{log.reason || '—'}</td>
                <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}><Num>{new Date(log.created_at).toLocaleString()}</Num></td>
              </Row>
            );
          })}
        </DataTable>
      </Card>
    </Page>
  );
}
