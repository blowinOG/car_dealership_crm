-- ============================================================================
-- Car DealerShip CRM — Начальные данные (Seed)
-- Пароль для демо-сотрудников (manager@dealership.local, rop@dealership.local):
-- "DemoPass123!" (bcrypt hash с cost=10)
-- ============================================================================

-- 1. Роли доступа
INSERT INTO roles (role_id, name, description)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'client',  'Покупатель / авторизованный клиент'),
    ('11111111-1111-1111-1111-111111111102', 'manager', 'Менеджер по продажам автосалона'),
    ('11111111-1111-1111-1111-111111111103', 'rop',     'Руководитель отдела продаж (РОП)')
ON CONFLICT (name) DO NOTHING;

-- 2. Правила программы лояльности и гарантии по умолчанию
INSERT INTO loyalty_rules (rule_id, vip_threshold, vip_warranty_months, base_warranty_months, bonus_rate_pct)
VALUES (
    '22222222-2222-2222-2222-222222222201',
    3000000.00,
    60,
    36,
    1.50
)
ON CONFLICT (rule_id) DO NOTHING;

-- 3. Демо-пользователи (пароль сотрудников: DemoPass123!)
INSERT INTO users (user_id, role_id, login_or_phone, password_hash, vk_id)
VALUES
    (
        '33333333-3333-3333-3333-333333333301',
        '11111111-1111-1111-1111-111111111102',
        'manager@dealership.local',
        '$2a$10$xHyVdy9eqqoosof9Yhy32O0l0yw0wUW0El8NvTNQsSO59XOWAvhnm',
        NULL
    ),
    (
        '33333333-3333-3333-3333-333333333304',
        '11111111-1111-1111-1111-111111111102',
        'manager2@dealership.local',
        '$2a$10$xHyVdy9eqqoosof9Yhy32O0l0yw0wUW0El8NvTNQsSO59XOWAvhnm',
        NULL
    ),
    (
        '33333333-3333-3333-3333-333333333302',
        '11111111-1111-1111-1111-111111111103',
        'rop@dealership.local',
        '$2a$10$xHyVdy9eqqoosof9Yhy32O0l0yw0wUW0El8NvTNQsSO59XOWAvhnm',
        NULL
    ),
    (
        '33333333-3333-3333-3333-333333333303',
        '11111111-1111-1111-1111-111111111101',
        '+79001234567',
        NULL,
        'vk_demo_1001'
    )
ON CONFLICT (login_or_phone) DO NOTHING;

-- 4. Демо-клиенты и лиды
INSERT INTO clients (client_id, user_id, full_name, phone, email, client_type, lead_source, pd_consent)
VALUES
    (
        '44444444-4444-4444-4444-444444444401',
        '33333333-3333-3333-3333-333333333303',
        'Иванов Иван Сергеевич',
        '+79001234567',
        'ivanov@example.com',
        'buyer',
        'site',
        TRUE
    ),
    (
        '44444444-4444-4444-4444-444444444402',
        NULL,
        'Петрова Мария Алексеевна',
        '+79007654321',
        'petrova@example.com',
        'lead',
        'vk',
        TRUE
    ),
    (
        '44444444-4444-4444-4444-444444444403',
        NULL,
        'Сидоров Дмитрий Олегович',
        '+79123334455',
        NULL,
        'lead',
        'call',
        TRUE
    )
ON CONFLICT (client_id) DO NOTHING;

-- 5. Бонусный счёт демо-покупателя
INSERT INTO loyalty_accounts (loyalty_id, client_id, tier, bonus_points, discount_pct)
VALUES (
    '55555555-5555-5555-5555-555555555501',
    '44444444-4444-4444-4444-444444444401',
    'Standard',
    15000,
    3
)
ON CONFLICT (client_id) DO NOTHING;

-- 6. Тестовые сделки для Канбан-доски (VIN согласованы с CatalogStubService)
INSERT INTO deals (deal_id, client_id, manager_id, booking_id, vehicle_vin, stage, amount)
VALUES
    (
        '66666666-6666-6666-6666-666666666601',
        '44444444-4444-4444-4444-444444444402',
        '33333333-3333-3333-3333-333333333301',
        NULL,
        'XTA219010L0123456',
        'new_lead',
        1250000.00
    ),
    (
        '66666666-6666-6666-6666-666666666602',
        '44444444-4444-4444-4444-444444444403',
        '33333333-3333-3333-3333-333333333301',
        NULL,
        'Z94K241BBNR098765',
        'test_drive',
        2890000.00
    ),
    (
        '66666666-6666-6666-6666-666666666603',
        '44444444-4444-4444-4444-444444444401',
        '33333333-3333-3333-3333-333333333301',
        NULL,
        'LVTDB21B3PD004321',
        'preparation',
        3450000.00
    )
ON CONFLICT (deal_id) DO NOTHING;

-- 7. Начальные сообщения истории взаимодействий
INSERT INTO interactions (interaction_id, client_id, manager_id, channel, content)
VALUES
    (
        '77777777-7777-7777-7777-777777777701',
        '44444444-4444-4444-4444-444444444401',
        '33333333-3333-3333-3333-333333333301',
        'chat',
        'Здравствуйте! Подтверждаем подготовку вашего автомобиля к выдаче.'
    ),
    (
        '77777777-7777-7777-7777-777777777702',
        '44444444-4444-4444-4444-444444444402',
        NULL,
        'vk',
        'Интересует наличие и комплектация автомобиля по акции.'
    )
ON CONFLICT (interaction_id) DO NOTHING;
