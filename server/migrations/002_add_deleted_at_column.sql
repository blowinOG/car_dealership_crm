-- ============================================================================
-- Миграция 002: добавление поддержки мягкого удаления (soft delete)
-- Соответствует Практической работе №1 (Задание 5: SQL-миграции)
-- ============================================================================

ALTER TABLE users   ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE deals   ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ DEFAULT NULL;

-- Индексы для быстрого поиска неудалённых (активных) записей
CREATE INDEX IF NOT EXISTS idx_users_deleted_at   ON users(deleted_at);
CREATE INDEX IF NOT EXISTS idx_clients_deleted_at ON clients(deleted_at);
CREATE INDEX IF NOT EXISTS idx_deals_deleted_at   ON deals(deleted_at);
