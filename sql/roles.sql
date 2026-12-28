-- ============================================================================
-- Car DealerShip CRM — Роли и привилегии PostgreSQL (принцип наименьших привилегий)
-- Соответствует Практической работе №2 (Обеспечение информационной безопасности)
-- и Приказу ФСТЭК России № 21 (защита журнала регистрации событий безопасности).
-- ============================================================================

-- 1. Создаём роль приложения (если ещё не существует)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_app_user') THEN
        CREATE ROLE crm_app_user LOGIN PASSWORD 'AppUser_2026_ChangeMe';
    END IF;
END
$$;

-- 2. Отзываем лишние права по умолчанию в схеме public
REVOKE ALL ON SCHEMA public FROM crm_app_user;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM crm_app_user;

-- 3. Выдаём минимально необходимые права на схему и таблицы
GRANT USAGE ON SCHEMA public TO crm_app_user;

-- Справочник ролей: только чтение
GRANT SELECT ON roles TO crm_app_user;

-- Учётные записи и карточки клиентов (DELETE нужен для выполнения ст. 14/21 152-ФЗ — удаление ПДн)
GRANT SELECT, INSERT, UPDATE, DELETE ON users, clients TO crm_app_user;

-- Операционные таблицы CRM (без права массового удаления/очистки)
GRANT SELECT, INSERT, UPDATE ON interactions, bookings, deals, warranties, loyalty_accounts, notifications, loyalty_rules TO crm_app_user;

-- Журнал аудита безопасности: ТОЛЬКО чтение и добавление записей!
GRANT SELECT, INSERT ON audit_logs TO crm_app_user;

-- Жёсткий запрет на изменение, удаление и очистку журнала аудита на уровне СУБД
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM crm_app_user;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM crm_app_user;

-- ============================================================================
-- Проверка защиты журнала аудита (выполнить от имени роли crm_app_user):
--   SET ROLE crm_app_user;
--   SELECT COUNT(*) FROM audit_logs;        -- OK (чтение разрешено)
--   DELETE FROM audit_logs;                 -- ERROR: permission denied for table audit_logs
--   TRUNCATE TABLE audit_logs;              -- ERROR: permission denied for table audit_logs
--   RESET ROLE;
-- ============================================================================
