-- ============================================================================
-- Car DealerShip CRM — Набор SQL-запросов (Практическая работа №1, Задание 4)
-- СУБД: PostgreSQL 16
-- ============================================================================

-- 1. SELECT: все сделки со статусом 'new_lead', отсортированные по дате создания (новые сверху)
SELECT deal_id, vehicle_vin, stage, amount, created_at
FROM deals
WHERE stage = 'new_lead'
ORDER BY created_at DESC;

-- 2. INNER JOIN: все сделки с ФИО, телефоном и email клиентов
SELECT d.deal_id,
       d.vehicle_vin,
       d.stage,
       d.amount,
       c.full_name AS client_name,
       c.phone     AS client_phone,
       c.email     AS client_email
FROM deals d
INNER JOIN clients c ON c.client_id = d.client_id
ORDER BY d.created_at DESC;

-- 3. Тройной JOIN: история взаимодействий с именем клиента, логином менеджера и его ролью
SELECT i.interaction_id,
       i.channel,
       i.content,
       i.created_at,
       c.full_name      AS client_name,
       u.login_or_phone AS manager_login,
       r.name           AS manager_role
FROM interactions i
INNER JOIN clients c ON c.client_id = i.client_id
LEFT JOIN users u    ON u.user_id = i.manager_id
LEFT JOIN roles r    ON r.role_id = u.role_id
ORDER BY i.created_at DESC;

-- 4. LEFT JOIN + GROUP BY: количество сделок у каждого клиента (включая клиентов с 0 сделок)
SELECT c.full_name,
       c.phone,
       COUNT(d.deal_id) AS deals_count,
       COALESCE(SUM(d.amount), 0) AS total_deals_amount
FROM clients c
LEFT JOIN deals d ON d.client_id = c.client_id
GROUP BY c.client_id, c.full_name, c.phone
ORDER BY deals_count DESC, c.full_name ASC;

-- 5. GROUP BY: количество сделок и общая сумма на каждом этапе воронки продаж
SELECT stage,
       COUNT(*)    AS deals_count,
       SUM(amount) AS stage_amount
FROM deals
GROUP BY stage
ORDER BY deals_count DESC;

-- 6. ILIKE: регистронезависимый поиск клиентов по части ФИО или email
SELECT client_id, full_name, phone, email, client_type
FROM clients
WHERE full_name ILIKE '%иван%'
   OR COALESCE(email, '') ILIKE '%example%';

-- 7. LIMIT / OFFSET: пагинация списка клиентов — вторая страница (по 5 записей)
SELECT client_id, full_name, phone, client_type, created_at
FROM clients
ORDER BY created_at DESC
LIMIT 5 OFFSET 5;

-- 8. UPDATE (в безопасной демонстрационной транзакции с откатом, чтобы не нарушать данные):
--    перевод сделки в этап 'qualified'
BEGIN;
UPDATE deals
SET stage = 'qualified'
WHERE deal_id = (SELECT deal_id FROM deals ORDER BY created_at DESC LIMIT 1)
RETURNING deal_id, vehicle_vin, stage;
ROLLBACK;

-- 9. DELETE (в безопасной транзакции с проверкой каскадного удаления связанных записей):
--    при удалении клиента каскадно удаляются его interactions, bookings, deals, loyalty_accounts
BEGIN;
DELETE FROM clients
WHERE client_id = (SELECT client_id FROM clients ORDER BY created_at DESC LIMIT 1)
RETURNING client_id, full_name;
ROLLBACK;

-- 10. Подзапрос / ORDER BY + LIMIT 1: клиент с наибольшим количеством сделок
SELECT c.full_name,
       c.phone,
       COUNT(d.deal_id) AS deals_count,
       COALESCE(SUM(d.amount), 0) AS total_amount
FROM clients c
INNER JOIN deals d ON d.client_id = c.client_id
GROUP BY c.client_id, c.full_name, c.phone
ORDER BY deals_count DESC, total_amount DESC
LIMIT 1;
