-- LOM Textile Factory Management System
-- Phase 2 Seed: Demo Admin & Employee logins (must_change_password = 1 on first real use)
-- Demo credentials (change immediately on first real use):
--   Admin:    admin@lom.pk    / LomAdmin!2026
--   Employee: staff@lom.pk    / LomStaff!2026

insert or ignore into users (
  id, email, full_name, role, password_hash, preferred_language,
  is_active, must_change_password, can_see_cost_profit, can_give_discounts, can_see_ledgers
) values
  (
    'usr-admin-1',
    'admin@lom.pk',
    'Hamza Noor',
    'admin',
    'pbkdf2$100000$9735a41f100f97944fd4a46fdf9adc52$33031db45d1ebcd23fd19f6224a3566c5f1731e69901b01d007cb374c6ca2b33',
    'en',
    1, 1, 1, 1, 1
  ),
  (
    'usr-staff-1',
    'staff@lom.pk',
    'Tariq Mahmood',
    'employee',
    'pbkdf2$100000$cf51dd3479b67d01b7958158dc729ef5$60f63be0963dcd080c15f6994cbb312eaef3aee4896c14106354b6fa2afbc076',
    'en',
    1, 1, 0, 0, 0
  );

insert or ignore into user_page_permissions (user_id, page_key, can_view, can_add, can_edit, can_cancel) values
  ('usr-staff-1', 'dashboard', 1, 0, 0, 0),
  ('usr-staff-1', 'production_board', 1, 0, 0, 0),
  ('usr-staff-1', 'stock', 1, 0, 0, 0),
  ('usr-staff-1', 'sales', 1, 1, 0, 0),
  ('usr-staff-1', 'parties', 1, 0, 0, 0);

insert or ignore into audit_logs (actor_id, actor_name, action, table_name, record_id, reason)
values ('usr-admin-1', 'Hamza Noor', 'added', 'users', 'admin@lom.pk, staff@lom.pk', 'Initial Admin & Staff accounts provisioned in D1');
