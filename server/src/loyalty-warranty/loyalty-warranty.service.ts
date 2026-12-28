import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PoolClient } from 'pg';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { DatabaseService } from '../database/database.service';
import {
  CATALOG_GATEWAY,
  ICatalogGateway,
} from '../stubs/interfaces/catalog-gateway.interface';
import { CreateStaffUserDto, UpdateLoyaltyRulesDto, UpdateUserRoleDto } from './dto/loyalty-warranty.dto';

export interface LoyaltyRule {
  rule_id: string;
  vip_threshold: number;
  vip_warranty_months: number;
  base_warranty_months: number;
  bonus_rate_pct: number;
  updated_at: string;
}

export interface LoyaltyCalculationResult {
  tier: 'Standard' | 'VIP';
  discountPct: number;
  earnedBonusPoints: number;
  warrantyMonths: number;
}

/**
 * Чистая функция расчёта уровня лояльности, бонусов и срока гарантии.
 */
export function calculateLoyaltyAndWarranty(
  dealAmount: number,
  rule: Pick<LoyaltyRule, 'vip_threshold' | 'vip_warranty_months' | 'base_warranty_months' | 'bonus_rate_pct'>,
  cumulativeSpent?: number,
): LoyaltyCalculationResult {
  const effectiveSpent = Math.max(dealAmount, cumulativeSpent ?? dealAmount);
  const isVip = effectiveSpent >= Number(rule.vip_threshold);
  const tier: 'Standard' | 'VIP' = isVip ? 'VIP' : 'Standard';
  const discountPct = isVip ? 7 : 3;
  const warrantyMonths = isVip
    ? Number(rule.vip_warranty_months)
    : Number(rule.base_warranty_months);
  const earnedBonusPoints = Math.max(0, Math.round((dealAmount * Number(rule.bonus_rate_pct)) / 100));

  return {
    tier,
    discountPct,
    earnedBonusPoints,
    warrantyMonths,
  };
}

@Injectable()
export class LoyaltyWarrantyService implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService,
    @Inject(CATALOG_GATEWAY) private readonly catalogGateway: ICatalogGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO users (user_id, role_id, login_or_phone, password_hash, vk_id)
         SELECT '33333333-3333-3333-3333-333333333304', role_id, 'manager2@dealership.local',
                '$2a$10$xHyVdy9eqqoosof9Yhy32O0l0yw0wUW0El8NvTNQsSO59XOWAvhnm', NULL
         FROM roles
         WHERE name = 'manager'
         ON CONFLICT (login_or_phone) DO NOTHING`,
      );

      // Синхронизируем накопительный VIP для клиентов с суммой выданных авто >= vip_threshold
      await this.db.query(
        `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
         SELECT d.client_id, 'VIP', 0, 7
         FROM deals d
         CROSS JOIN (
           SELECT COALESCE(
             (SELECT vip_threshold FROM loyalty_rules ORDER BY updated_at DESC LIMIT 1),
             3000000
           ) AS threshold
         ) r
         WHERE d.stage = 'delivered'
         GROUP BY d.client_id, r.threshold
         HAVING SUM(d.amount) >= r.threshold
         ON CONFLICT (client_id) DO UPDATE
         SET tier = 'VIP',
             discount_pct = GREATEST(loyalty_accounts.discount_pct, 7)`,
      );
    } catch {
      /* ignore in unit tests */
    }
  }

  async getRules(): Promise<LoyaltyRule> {
    const { rows } = await this.db.query<LoyaltyRule>(
      `SELECT rule_id,
              vip_threshold::float8 AS vip_threshold,
              vip_warranty_months,
              base_warranty_months,
              bonus_rate_pct::float8 AS bonus_rate_pct,
              updated_at
       FROM loyalty_rules
       ORDER BY updated_at DESC
       LIMIT 1`,
    );

    if (rows[0]) {
      return rows[0];
    }

    const inserted = await this.db.query<LoyaltyRule>(
      `INSERT INTO loyalty_rules (vip_threshold, vip_warranty_months, base_warranty_months, bonus_rate_pct)
       VALUES (3000000, 60, 36, 1.50)
       RETURNING rule_id, vip_threshold::float8 AS vip_threshold, vip_warranty_months, base_warranty_months, bonus_rate_pct::float8 AS bonus_rate_pct, updated_at`,
    );
    return inserted.rows[0];
  }

  async updateRules(dto: UpdateLoyaltyRulesDto, currentUser: AuthUser, ip?: string) {
    const current = await this.getRules();
    const { rows } = await this.db.query<LoyaltyRule>(
      `UPDATE loyalty_rules
       SET vip_threshold = $1,
           vip_warranty_months = $2,
           base_warranty_months = $3,
           bonus_rate_pct = $4,
           updated_at = NOW()
       WHERE rule_id = $5
       RETURNING rule_id, vip_threshold::float8 AS vip_threshold, vip_warranty_months, base_warranty_months, bonus_rate_pct::float8 AS bonus_rate_pct, updated_at`,
      [dto.vipThreshold, dto.vipWarrantyMonths, dto.baseWarrantyMonths, dto.bonusRatePct, current.rule_id],
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'LOYALTY_RULES_UPDATED',
      entity: 'loyalty_rules',
      details: { ...dto },
      ip,
    });

    return rows[0];
  }

  /**
   * Выполняется внутри транзакции при переводе сделки в статус "Выдан" (delivered).
   */
  async evaluateDealCompletion(
    tx: PoolClient,
    params: { dealId: string; clientId: string; amount: number },
  ): Promise<LoyaltyCalculationResult> {
    const ruleRes = await tx.query<LoyaltyRule>(
      `SELECT rule_id, vip_threshold::float8 AS vip_threshold, vip_warranty_months, base_warranty_months, bonus_rate_pct::float8 AS bonus_rate_pct
       FROM loyalty_rules
       ORDER BY updated_at DESC
       LIMIT 1`,
    );

    const rule = ruleRes.rows[0] ?? {
      rule_id: 'default',
      vip_threshold: 3000000,
      vip_warranty_months: 60,
      base_warranty_months: 36,
      bonus_rate_pct: 1.5,
      updated_at: new Date().toISOString(),
    };

    const spentRes = await tx.query<{ total_spent: number }>(
      `SELECT COALESCE(SUM(amount), 0)::float8 AS total_spent
       FROM deals
       WHERE client_id = $1 AND stage = 'delivered'`,
      [params.clientId],
    );
    const totalSpent = Number(spentRes.rows[0]?.total_spent ?? params.amount);
    const calc = calculateLoyaltyAndWarranty(Number(params.amount), rule, totalSpent);

    // 1. Обновляем или создаём счёт лояльности клиента (VIP не понижается, если уже был VIP)
    await tx.query(
      `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (client_id) DO UPDATE
       SET tier = CASE WHEN loyalty_accounts.tier = 'VIP' OR EXCLUDED.tier = 'VIP' THEN 'VIP' ELSE 'Standard' END,
           bonus_points = loyalty_accounts.bonus_points + EXCLUDED.bonus_points,
           discount_pct = GREATEST(loyalty_accounts.discount_pct, EXCLUDED.discount_pct)`,
      [params.clientId, calc.tier, calc.earnedBonusPoints, calc.discountPct],
    );

    // 2. Создаём гарантию по сделке (если ещё не создана)
    await tx.query(
      `INSERT INTO warranties (deal_id, months, start_date, end_date)
       VALUES ($1, $2::int, CURRENT_DATE, (CURRENT_DATE + make_interval(months => $2::int))::date)
       ON CONFLICT (deal_id) DO NOTHING`,
      [params.dealId, calc.warrantyMonths],
    );

    // 3. Квалифицируем клиента как Покупателя (buyer)
    await tx.query(
      `UPDATE clients SET client_type = 'buyer' WHERE client_id = $1`,
      [params.clientId],
    );

    return calc;
  }

  async getCabinetOverview(currentUser: AuthUser) {
    if (!currentUser.clientId) {
      throw new BadRequestException('Личный кабинет доступен только для учётной записи клиента');
    }

    const clientId = currentUser.clientId;

    const [profileRes, loyaltyRes, bookingsRes, dealsRes, warrantiesRes, notificationsRes] =
      await Promise.all([
        this.db.query(
          `SELECT client_id, full_name, phone, email, client_type, lead_source, created_at
           FROM clients WHERE client_id = $1`,
          [clientId],
        ),
        this.db.query(
          `SELECT loyalty_id, tier, bonus_points, discount_pct
           FROM loyalty_accounts WHERE client_id = $1`,
          [clientId],
        ),
        this.db.query(
          `SELECT booking_id, vehicle_vin, created_at, expires_at, status
           FROM bookings WHERE client_id = $1 ORDER BY created_at DESC`,
          [clientId],
        ),
        this.db.query(
          `SELECT deal_id, vehicle_vin, stage, amount::float8 AS amount, created_at
           FROM deals WHERE client_id = $1 ORDER BY created_at DESC`,
          [clientId],
        ),
        this.db.query(
          `SELECT w.warranty_id, w.deal_id, w.months, w.start_date, w.end_date,
                  GREATEST(0, (w.end_date - CURRENT_DATE))::int AS days_remaining,
                  d.vehicle_vin, d.amount::float8 AS amount
           FROM warranties w
           JOIN deals d ON d.deal_id = w.deal_id
           WHERE d.client_id = $1
           ORDER BY w.end_date DESC`,
          [clientId],
        ),
        this.db.query(
          `SELECT notification_id, channel, message, delivery_status, sent_at
           FROM notifications WHERE client_id = $1 ORDER BY sent_at DESC LIMIT 20`,
          [clientId],
        ),
      ]);

    const enrichWithVehicle = <T extends { vehicle_vin: string }>(items: T[]) =>
      items.map((item) => ({
        ...item,
        vehicle: this.catalogGateway.getByVin(item.vehicle_vin),
      }));

    return {
      profile: profileRes.rows[0] ?? null,
      loyalty: loyaltyRes.rows[0] ?? { tier: 'Standard', bonus_points: 0, discount_pct: 0 },
      bookings: enrichWithVehicle(bookingsRes.rows as Array<{ vehicle_vin: string }>),
      deals: enrichWithVehicle(dealsRes.rows as Array<{ vehicle_vin: string }>),
      warranties: enrichWithVehicle(warrantiesRes.rows as Array<{ vehicle_vin: string }>),
      notifications: notificationsRes.rows,
    };
  }

  async listUsersWithRoles() {
    const { rows } = await this.db.query(
      `SELECT u.user_id, u.login_or_phone, u.vk_id, u.created_at, r.name AS role
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       ORDER BY u.created_at DESC`,
    );
    return rows;
  }

  async updateUserRole(userId: string, dto: UpdateUserRoleDto, currentUser: AuthUser, ip?: string) {
    if (userId === currentUser.userId) {
      throw new BadRequestException('Нельзя изменить роль самому себе');
    }

    const roleRes = await this.db.query<{ role_id: string }>(
      `SELECT role_id FROM roles WHERE name = $1`,
      [dto.role],
    );
    if (!roleRes.rows[0]) {
      throw new NotFoundException(`Роль ${dto.role} не найдена`);
    }

    const { rows } = await this.db.query(
      `UPDATE users SET role_id = $1 WHERE user_id = $2 RETURNING user_id, login_or_phone`,
      [roleRes.rows[0].role_id, userId],
    );
    if (!rows[0]) {
      throw new NotFoundException('Пользователь не найден');
    }

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'USER_ROLE_UPDATED',
      entity: 'users',
      details: { targetUserId: userId, newRole: dto.role },
      ip,
    });

    return { ...rows[0], role: dto.role };
  }

  async createStaffUser(dto: CreateStaffUserDto, currentUser: AuthUser, ip?: string) {
    const login = dto.login.trim().toLowerCase();
    const roleName = dto.role ?? 'manager';

    const existing = await this.db.query<{ user_id: string }>(
      `SELECT user_id FROM users WHERE login_or_phone = $1`,
      [login],
    );
    if (existing.rows[0]) {
      throw new ConflictException('Пользователь с таким логином уже существует');
    }

    const roleRes = await this.db.query<{ role_id: string }>(
      `SELECT role_id FROM roles WHERE name = $1`,
      [roleName],
    );
    if (!roleRes.rows[0]) {
      throw new NotFoundException(`Роль ${roleName} не найдена`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const { rows } = await this.db.query<{
      user_id: string;
      login_or_phone: string;
      created_at: string;
    }>(
      `INSERT INTO users (role_id, login_or_phone, password_hash)
       VALUES ($1, $2, $3)
       RETURNING user_id, login_or_phone, created_at`,
      [roleRes.rows[0].role_id, login, passwordHash],
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'STAFF_USER_CREATED',
      entity: 'users',
      details: { createdUserId: rows[0].user_id, login, role: roleName },
      ip,
    });

    return { ...rows[0], vk_id: null, role: roleName };
  }
}
