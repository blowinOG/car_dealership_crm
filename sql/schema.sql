-- ============================================================================
-- Car DealerShip CRM — Полная схема базы данных (PostgreSQL)
-- Соответствует физической модели данных (Лабораторная работа №3)
-- и требованиям ИБ ФСТЭК/ФСБ (Лабораторная работа №4).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Роли доступа
CREATE TABLE IF NOT EXISTS roles (
    role_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(30)  NOT NULL UNIQUE CHECK (name IN ('client', 'manager', 'rop')),
    description VARCHAR(120) NOT NULL
);

-- 2. Учётные записи (сотрудники и авторизованные клиенты)
CREATE TABLE IF NOT EXISTS users (
    user_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id        UUID NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
    login_or_phone VARCHAR(100) NOT NULL UNIQUE,
    password_hash  TEXT NULL,
    vk_id          VARCHAR(50) NULL UNIQUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Карточки клиентов и потенциальных покупателей (лидов)
CREATE TABLE IF NOT EXISTS clients (
    client_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NULL UNIQUE REFERENCES users(user_id) ON DELETE SET NULL,
    full_name   VARCHAR(150) NOT NULL,
    phone       VARCHAR(30)  NOT NULL,
    email       VARCHAR(255) NULL,
    client_type VARCHAR(20)  NOT NULL DEFAULT 'lead' CHECK (client_type IN ('lead', 'buyer')),
    lead_source VARCHAR(30)  NOT NULL DEFAULT 'site' CHECK (lead_source IN ('site', 'vk', 'call')),
    pd_consent  BOOLEAN      NOT NULL CHECK (pd_consent = TRUE),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 4. История взаимодействий и омниканальный чат
CREATE TABLE IF NOT EXISTS interactions (
    interaction_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id      UUID NOT NULL REFERENCES clients(client_id) ON DELETE CASCADE,
    manager_id     UUID NULL REFERENCES users(user_id) ON DELETE SET NULL,
    channel        VARCHAR(20) NOT NULL CHECK (channel IN ('chat', 'vk', 'sms', 'email', 'call', 'note')),
    content        TEXT NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Онлайн-бронирования автомобилей (таймер автоотмены 24 часа)
-- Привязка к автомобилю выполняется по VIN из сервиса-заглушки CatalogStubService
CREATE TABLE IF NOT EXISTS bookings (
    booking_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id   UUID NOT NULL REFERENCES clients(client_id) ON DELETE CASCADE,
    vehicle_vin VARCHAR(17) NOT NULL CHECK (char_length(vehicle_vin) = 17),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'confirmed', 'expired', 'cancelled'))
);

-- 6. Сделки воронки продаж (Канбан-доска)
CREATE TABLE IF NOT EXISTS deals (
    deal_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id   UUID NOT NULL REFERENCES clients(client_id) ON DELETE CASCADE,
    manager_id  UUID NULL REFERENCES users(user_id) ON DELETE SET NULL,
    booking_id  UUID NULL REFERENCES bookings(booking_id) ON DELETE SET NULL,
    vehicle_vin VARCHAR(17) NOT NULL CHECK (char_length(vehicle_vin) = 17),
    stage       VARCHAR(30) NOT NULL DEFAULT 'new_lead'
                CHECK (stage IN ('new_lead', 'qualified', 'test_drive', 'booking_payment', 'preparation', 'delivered')),
    amount      NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Гарантийные обязательства по выданным сделкам
CREATE TABLE IF NOT EXISTS warranties (
    warranty_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deal_id     UUID NOT NULL UNIQUE REFERENCES deals(deal_id) ON DELETE CASCADE,
    months      SMALLINT NOT NULL CHECK (months > 0),
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL CHECK (end_date >= start_date)
);

-- 8. Счета программы лояльности клиентов
CREATE TABLE IF NOT EXISTS loyalty_accounts (
    loyalty_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id    UUID NOT NULL UNIQUE REFERENCES clients(client_id) ON DELETE CASCADE,
    tier         VARCHAR(20) NOT NULL DEFAULT 'Standard' CHECK (tier IN ('Standard', 'VIP')),
    bonus_points INTEGER NOT NULL DEFAULT 0 CHECK (bonus_points >= 0),
    discount_pct SMALLINT NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100)
);

-- 9. Журнал отправленных уведомлений (через NotificationStubService)
CREATE TABLE IF NOT EXISTS notifications (
    notification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id       UUID NOT NULL REFERENCES clients(client_id) ON DELETE CASCADE,
    channel         VARCHAR(20) NOT NULL CHECK (channel IN ('vk', 'sms', 'email', 'push')),
    message         TEXT NOT NULL,
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'failed')),
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Конструктор правил программы лояльности и гарантий (настраивается РОП)
CREATE TABLE IF NOT EXISTS loyalty_rules (
    rule_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vip_threshold       NUMERIC(12, 2) NOT NULL DEFAULT 3000000.00 CHECK (vip_threshold >= 0),
    vip_warranty_months SMALLINT NOT NULL DEFAULT 60 CHECK (vip_warranty_months > 0),
    base_warranty_months SMALLINT NOT NULL DEFAULT 36 CHECK (base_warranty_months > 0),
    bonus_rate_pct      NUMERIC(5, 2) NOT NULL DEFAULT 1.50 CHECK (bonus_rate_pct >= 0),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Журнал аудита безопасности (требование ФСТЭК №4)
CREATE TABLE IF NOT EXISTS audit_logs (
    log_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NULL REFERENCES users(user_id) ON DELETE SET NULL,
    action     VARCHAR(80) NOT NULL,
    entity     VARCHAR(50) NOT NULL,
    details    JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip         VARCHAR(45) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Индексы для ускорения выборок CRM
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_clients_phone          ON clients(phone);
CREATE INDEX IF NOT EXISTS idx_deals_stage            ON deals(stage);
CREATE INDEX IF NOT EXISTS idx_bookings_expires_at    ON bookings(expires_at);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_vin   ON bookings(vehicle_vin);
CREATE INDEX IF NOT EXISTS idx_interactions_client_id ON interactions(client_id);
CREATE INDEX IF NOT EXISTS idx_notifications_client_id ON notifications(client_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at  ON audit_logs(created_at DESC);
