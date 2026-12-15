import { Check, ShieldCheck, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Banner, Card, DataTable, Field, Num, Page, PageHeader, Row, SaveBar, type BannerMsg } from '../components/ui/PageKit';
import { NAV_ITEMS, type PageId } from '../config/navigation';
import { useI18n } from '../i18n';
import {
  ALL_PERMISSION_PAGES,
  apiRequest,
  type AuditLogRecord,
  type PagePermissionRow,
  type ProfileRecord,
} from '../lib/serverConnection';
import { SquircleButton } from '../components/ui/SquircleButton';
import { useFactoryStore } from '../lib/factoryStore';
import { passwordKey } from '../lib/passwordKey';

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
  const { state } = useFactoryStore();

  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [permsByUser, setPermsByUser] = useState<Record<string, PagePermissionRow[]>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [statusMsg, setStatusMsg] = useState<BannerMsg>(null);
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    const [usersRes, logsRes] = await Promise.all([
      apiRequest<{ users: ProfileRecord[] }>('/api/users'),
      apiRequest<{ logs: AuditLogRecord[] }>('/api/audit-logs'),
    ]);
    setProfiles(usersRes.users);
    setSelectedId((cur) => cur || (usersRes.users.find((p) => p.role === 'employee') ?? usersRes.users[0]).id);
    setPermsByUser(Object.fromEntries(usersRes.users.map((u) => [u.id, u.permissions ?? []])));
    setAuditLogs(
      logsRes.logs.map((row) => ({
        ...row,
        before_data: typeof row.before_data === 'string' ? JSON.parse(row.before_data) : row.before_data,
        after_data: typeof row.after_data === 'string' ? JSON.parse(row.after_data) : row.after_data,
      })),
    );
  }, []);

  // Loaded on opening only: reloading on a timer would wipe ticks the Admin has not saved yet
  useEffect(() => {
    loadAll().catch((err: unknown) => setStatusMsg({ tone: 'err', text: err instanceof Error ? err.message : String(err) }));
  }, [loadAll]);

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

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSaving(true);
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ full_name: newName, email: newEmail, key: await passwordKey(newEmail, newPassword) }),
      });
      setStatusMsg({ tone: 'ok', text: t('msgStaffAdded', { name: newName.trim() }) });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await loadAll();
    } catch (err) {
      setStatusMsg({ tone: 'err', text: err instanceof Error ? err.message : t('errSaveFailed') });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!selectedProfile) return;
    setStatusMsg(null);
    setSaving(true);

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

    setStatusMsg({ tone: 'ok', text: t('msgUserSaved', { name: selectedProfile.full_name }) });
  };

  // Sign-ins and permission changes come from the server log; sales, purchases etc. from the factory data
  const shownLogs: AuditLogRecord[] = [
    ...state.auditLogs.slice(0, 100).map((a) => ({
      id: -a.id,
      actor_id: null,
      actor_name: a.actorName,
      action: a.action,
      table_name: a.tableName,
      record_id: a.recordId,
      serial_no: a.serialNo,
      reason: a.reason,
      before_data: a.beforeData,
      after_data: a.afterData,
      created_at: a.createdAt,
    })),
    // SQLite times are UTC without a marker
    ...auditLogs.map((l) => ({ ...l, created_at: `${l.created_at.replace(' ', 'T')}Z` })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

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
      <PageHeader
        title={t('usersPageTitle')}
        sub={t('usersPageSub')}
        icon={<ShieldCheck size={18} style={{ color: 'var(--brand-green)' }} />}
        actions={
          <>
            <span className="sq-12 lom-badge" style={{ padding: '8px 12px', fontSize: '12.5px', background: 'var(--status-success-bg)', color: 'var(--status-success)' }}>
              {t('usersActiveCount', { active: activeCount, total: profiles.length })}
            </span>
          </>
        }
      />

      <Banner msg={statusMsg} />

      <Card onSubmit={handleAddStaff} className="lom-form-grid">
        <h2 className="font-display lom-h2 lom-span-all" style={{ margin: 0 }}>{t('addStaffTitle')}</h2>
        <Field label={t('colName')}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} required autoComplete="off" className="lom-input sq-12" />
        </Field>
        <Field label={t('emailLabel')}>
          <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required dir="ltr" autoComplete="off" className="lom-input sq-12" />
        </Field>
        <Field label={t('tempPasswordLabel')}>
          <input value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} dir="ltr" autoComplete="off" className="lom-input sq-12" />
          <span className="lom-field-hint">{t('tempPasswordHint')}</span>
        </Field>
        <SaveBar>
          <SquircleButton type="submit" variant="primary" radius={12} size="lg" disabled={saving}>
            <UserPlus size={16} />
            <span>{t('addStaffBtn')}</span>
          </SquircleButton>
        </SaveBar>
      </Card>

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
          {shownLogs.map((log) => {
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
