import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { DatabaseService } from '../database/database.service';
import {
  CATALOG_GATEWAY,
  ICatalogGateway,
} from '../stubs/interfaces/catalog-gateway.interface';
import {
  INotificationGateway,
  NOTIFICATION_GATEWAY,
} from '../stubs/interfaces/notification-gateway.interface';
import {
  IVkLeadGateway,
  VK_LEAD_GATEWAY,
} from '../stubs/interfaces/vk-lead-gateway.interface';
import {
  CreateClientDto,
  CreateInteractionDto,
  CreateSiteLeadDto,
  UpdateClientDto,
  UpdateClientLoyaltyDto,
  VkWebhookStubDto,
} from './dto/leads-clients.dto';

@Injectable()
export class LeadCrmService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService,
    @Inject(CATALOG_GATEWAY) private readonly catalogGateway: ICatalogGateway,
    @Inject(VK_LEAD_GATEWAY) private readonly vkGateway: IVkLeadGateway,
    @Inject(NOTIFICATION_GATEWAY) private readonly notificationGateway: INotificationGateway,
  ) {}

  async captureSiteLead(dto: CreateSiteLeadDto, ip?: string) {
    if (dto.pdConsent !== true) {
      throw new BadRequestException('Требуется обязательное согласие на обработку персональных данных (ФЗ-152)');
    }

    let vehiclePrice = 0;
    let vehicleLabel = '';
    if (dto.vehicleVin) {
      const vehicle = this.catalogGateway.getByVin(dto.vehicleVin);
      if (!vehicle) {
        throw new NotFoundException(`Автомобиль с VIN ${dto.vehicleVin} не найден в каталоге`);
      }
      if (vehicle.stockStatus === 'reserved') {
        throw new BadRequestException(
          'Автомобиль уже находится в резерве — подача заявки временно недоступна',
        );
      }
      if (vehicle.stockStatus === 'sold') {
        throw new BadRequestException(
          'Автомобиль уже продан — подача заявки по нему недоступна',
        );
      }
      vehiclePrice = vehicle.price;
      vehicleLabel = `${vehicle.brand} ${vehicle.model} (${vehicle.vin})`;
    }

    const result = await this.db.transaction(async (tx) => {
      const existing = await tx.query<{ client_id: string }>(
        `SELECT client_id FROM clients WHERE phone = $1 LIMIT 1`,
        [dto.phone.trim()],
      );

      let clientId: string;
      let isNew = false;

      if (existing.rows[0]) {
        clientId = existing.rows[0].client_id;
        await tx.query(
          `UPDATE clients
           SET full_name = COALESCE(NULLIF($1, ''), full_name),
               email = COALESCE($2, email)
           WHERE client_id = $3`,
          [dto.fullName.trim(), dto.email ?? null, clientId],
        );
      } else {
        isNew = true;
        const inserted = await tx.query<{ client_id: string }>(
          `INSERT INTO clients (full_name, phone, email, client_type, lead_source, pd_consent)
           VALUES ($1, $2, $3, 'lead', 'site', TRUE)
           RETURNING client_id`,
          [dto.fullName.trim(), dto.phone.trim(), dto.email ?? null],
        );
        clientId = inserted.rows[0].client_id;

        await tx.query(
          `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
           VALUES ($1, 'Standard', 0, 0)
           ON CONFLICT (client_id) DO NOTHING`,
          [clientId],
        );
      }

      let dealId: string | null = null;
      if (dto.vehicleVin) {
        const dealRes = await tx.query<{ deal_id: string }>(
          `INSERT INTO deals (client_id, vehicle_vin, stage, amount)
           VALUES ($1, $2, 'new_lead', $3)
           RETURNING deal_id`,
          [clientId, dto.vehicleVin.toUpperCase(), vehiclePrice],
        );
        dealId = dealRes.rows[0].deal_id;
      }

      const parts: string[] = [];
      if (dto.comment?.trim()) parts.push(dto.comment.trim());
      if (vehicleLabel) parts.push(`Интересующий автомобиль: ${vehicleLabel}`);
      if (dto.priceDropSubscribe) parts.push('Подписка на уведомления о снижении цены');

      const interactionText = parts.length > 0 ? parts.join(' | ') : 'Заявка с сайта на консультацию';
      await tx.query(
        `INSERT INTO interactions (client_id, channel, content)
         VALUES ($1, 'note', $2)`,
        [clientId, interactionText],
      );

      return { clientId, dealId, isNew };
    });

    await this.notificationGateway.sendManagerPush(
      'Новый лид с сайта',
      `${dto.fullName} (${dto.phone})${vehicleLabel ? ` — ${vehicleLabel}` : ''}`,
      result.clientId,
    );

    await this.notificationGateway.sendClientNotice(
      result.clientId,
      'sms',
      `Спасибо, ${dto.fullName}! Ваша заявка принята. Менеджер скоро свяжется с вами.`,
    );

    await this.auditService.log({
      action: 'LEAD_CAPTURED_SITE',
      entity: 'clients',
      details: {
        clientId: result.clientId,
        dealId: result.dealId,
        vehicleVin: dto.vehicleVin ?? null,
        pdConsent: true,
        consentVersion: 'v1.0',
        priceDropSubscribe: Boolean(dto.priceDropSubscribe),
        consentedAt: new Date().toISOString(),
      },
      ip,
    });

    return {
      message: 'Заявка успешно создана в CRM',
      ...result,
    };
  }

  async handleVkWebhook(payload: VkWebhookStubDto, ip?: string) {
    const incoming = payload.fullName || payload.phone
      ? this.vkGateway.parseLeadEvent(payload as Record<string, unknown>)
      : this.vkGateway.simulateIncomingLead(payload.vehicleVin);

    const vin = incoming.vehicleVin || 'Z94K241BBNR098765';
    const vehicle = this.catalogGateway.getByVin(vin);
    const amount = vehicle ? vehicle.price : 2500000;

    const result = await this.db.transaction(async (tx) => {
      const existing = await tx.query<{ client_id: string }>(
        `SELECT client_id FROM clients WHERE phone = $1 LIMIT 1`,
        [incoming.phone],
      );

      let clientId: string;
      if (existing.rows[0]) {
        clientId = existing.rows[0].client_id;
      } else {
        const inserted = await tx.query<{ client_id: string }>(
          `INSERT INTO clients (full_name, phone, client_type, lead_source, pd_consent)
           VALUES ($1, $2, 'lead', 'vk', TRUE)
           RETURNING client_id`,
          [incoming.fullName, incoming.phone],
        );
        clientId = inserted.rows[0].client_id;

        await tx.query(
          `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
           VALUES ($1, 'Standard', 0, 0)
           ON CONFLICT (client_id) DO NOTHING`,
          [clientId],
        );
      }

      const dealRes = await tx.query<{ deal_id: string }>(
        `INSERT INTO deals (client_id, vehicle_vin, stage, amount)
         VALUES ($1, $2, 'new_lead', $3)
         RETURNING deal_id`,
        [clientId, vin, amount],
      );

      await tx.query(
        `INSERT INTO interactions (client_id, channel, content)
         VALUES ($1, 'vk', $2)`,
        [clientId, `[VK ${incoming.vkId}] ${incoming.message}`],
      );

      return { clientId, dealId: dealRes.rows[0].deal_id, incoming };
    });

    await this.notificationGateway.sendManagerPush(
      'Новый лид из VK',
      `${incoming.fullName} (${incoming.phone}): ${incoming.message}`,
      result.clientId,
    );

    await this.notificationGateway.sendClientNotice(
      result.clientId,
      'vk',
      'Ваше обращение из ВКонтакте передано менеджеру автосалона.',
    );

    await this.auditService.log({
      action: 'LEAD_CAPTURED_VK_STUB',
      entity: 'clients',
      details: { clientId: result.clientId, dealId: result.dealId, vkId: incoming.vkId },
      ip,
    });

    return {
      message: 'Лид из VK успешно обработан и добавлен в Канбан-воронку',
      clientId: result.clientId,
      dealId: result.dealId,
      lead: incoming,
    };
  }

  async listClients(search?: string, source?: string, clientType?: string) {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (search?.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(`(c.full_name ILIKE $${params.length} OR c.phone ILIKE $${params.length} OR COALESCE(c.email, '') ILIKE $${params.length})`);
    }
    if (source && ['site', 'vk', 'call'].includes(source)) {
      params.push(source);
      conditions.push(`c.lead_source = $${params.length}`);
    }
    if (clientType && ['lead', 'buyer'].includes(clientType)) {
      params.push(clientType);
      conditions.push(`c.client_type = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await this.db.query(
      `SELECT c.client_id, c.user_id, c.full_name, c.phone, c.email,
              c.client_type, c.lead_source, c.pd_consent, c.created_at,
              COALESCE(la.tier, 'Standard') AS loyalty_tier,
              COALESCE(la.bonus_points, 0)::int AS bonus_points,
              COALESCE(la.discount_pct, 0)::int AS discount_pct,
              COALESCE((SELECT SUM(d.amount)::float8 FROM deals d WHERE d.client_id = c.client_id AND d.stage = 'delivered'), 0) AS total_spent,
              (SELECT COUNT(*)::int FROM deals d WHERE d.client_id = c.client_id) AS deals_count,
              (SELECT COUNT(*)::int FROM bookings b WHERE b.client_id = c.client_id AND b.status = 'active') AS active_bookings_count
       FROM clients c
       LEFT JOIN loyalty_accounts la ON la.client_id = c.client_id
       ${whereClause}
       ORDER BY c.created_at DESC`,
      params,
    );
    return rows;
  }

  async createClientByManager(dto: CreateClientDto, currentUser: AuthUser, ip?: string) {
    const phone = dto.phone.trim();
    const existing = await this.db.query<{ client_id: string }>(
      `SELECT client_id FROM clients WHERE phone = $1 LIMIT 1`,
      [phone],
    );
    if (existing.rows[0]) {
      throw new ConflictException('Клиент с таким номером телефона уже существует');
    }

    const emailValue = dto.email?.trim() ? dto.email.trim() : null;
    const clientType = dto.clientType ?? 'lead';
    const leadSource = dto.leadSource ?? 'call';

    const created = await this.db.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO clients (full_name, phone, email, client_type, lead_source, pd_consent)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING *`,
        [dto.fullName.trim(), phone, emailValue, clientType, leadSource],
      );
      const client = inserted.rows[0];

      await tx.query(
        `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
         VALUES ($1, 'Standard', 0, 0)
         ON CONFLICT (client_id) DO NOTHING`,
        [client.client_id],
      );

      if (dto.note?.trim()) {
        await tx.query(
          `INSERT INTO interactions (client_id, manager_id, channel, content)
           VALUES ($1, $2, 'note', $3)`,
          [client.client_id, currentUser.userId, dto.note.trim()],
        );
      }

      return client;
    });

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'CLIENT_CREATED_BY_STAFF',
      entity: 'clients',
      details: { clientId: created.client_id, phone },
      ip,
    });

    return created;
  }

  async getClientDetails(clientId: string) {
    const clientRes = await this.db.query(
      `SELECT c.client_id, c.user_id, c.full_name, c.phone, c.email,
              c.client_type, c.lead_source, c.pd_consent, c.created_at,
              COALESCE(la.tier, 'Standard') AS loyalty_tier,
              COALESCE(la.bonus_points, 0)::int AS bonus_points,
              COALESCE(la.discount_pct, 0)::int AS discount_pct,
              COALESCE((SELECT SUM(d.amount)::float8 FROM deals d WHERE d.client_id = c.client_id AND d.stage = 'delivered'), 0) AS total_spent
       FROM clients c
       LEFT JOIN loyalty_accounts la ON la.client_id = c.client_id
       WHERE c.client_id = $1`,
      [clientId],
    );

    if (!clientRes.rows[0]) {
      throw new NotFoundException('Карточка клиента не найдена');
    }

    const [dealsRes, bookingsRes, interactionsRes, notificationsRes] = await Promise.all([
      this.db.query(
        `SELECT d.deal_id, d.vehicle_vin, d.stage, d.amount::float8 AS amount, d.created_at,
                u.login_or_phone AS manager_login
         FROM deals d
         LEFT JOIN users u ON u.user_id = d.manager_id
         WHERE d.client_id = $1
         ORDER BY d.created_at DESC`,
        [clientId],
      ),
      this.db.query(
        `SELECT booking_id, vehicle_vin, created_at, expires_at, status
         FROM bookings
         WHERE client_id = $1
         ORDER BY created_at DESC`,
        [clientId],
      ),
      this.db.query(
        `SELECT i.interaction_id, i.client_id, i.manager_id, i.channel, i.content, i.created_at,
                u.login_or_phone AS manager_login
         FROM interactions i
         LEFT JOIN users u ON u.user_id = i.manager_id
         WHERE i.client_id = $1
         ORDER BY i.created_at DESC`,
        [clientId],
      ),
      this.db.query(
        `SELECT notification_id, channel, message, delivery_status, sent_at
         FROM notifications
         WHERE client_id = $1
         ORDER BY sent_at DESC
         LIMIT 30`,
        [clientId],
      ),
    ]);

    const enrichWithVehicle = <T extends { vehicle_vin: string }>(items: T[]) =>
      items.map((item) => ({
        ...item,
        vehicle: this.catalogGateway.getByVin(item.vehicle_vin),
      }));

    return {
      client: clientRes.rows[0],
      deals: enrichWithVehicle(dealsRes.rows as Array<{ vehicle_vin: string }>),
      bookings: enrichWithVehicle(bookingsRes.rows as Array<{ vehicle_vin: string }>),
      interactions: interactionsRes.rows,
      notifications: notificationsRes.rows,
    };
  }

  async updateClientLoyalty(
    clientId: string,
    dto: UpdateClientLoyaltyDto,
    currentUser: AuthUser,
    ip?: string,
  ) {
    const clientCheck = await this.db.query<{ client_id: string }>(
      `SELECT client_id FROM clients WHERE client_id = $1`,
      [clientId],
    );
    if (!clientCheck.rows[0]) {
      throw new NotFoundException('Карточка клиента не найдена');
    }

    const currentRes = await this.db.query<{
      tier: 'Standard' | 'VIP';
      bonus_points: number;
      discount_pct: number;
    }>(
      `SELECT tier, bonus_points, discount_pct FROM loyalty_accounts WHERE client_id = $1`,
      [clientId],
    );
    const current = currentRes.rows[0] ?? { tier: 'Standard', bonus_points: 0, discount_pct: 0 };

    const nextTier = dto.tier ?? current.tier;
    const nextBonus = dto.bonusPoints ?? current.bonus_points;
    let nextDiscount = dto.discountPct ?? current.discount_pct;
    if (dto.tier && dto.discountPct === undefined) {
      nextDiscount = dto.tier === 'VIP' ? Math.max(current.discount_pct, 7) : 3;
    }

    const { rows } = await this.db.query(
      `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (client_id) DO UPDATE
       SET tier = EXCLUDED.tier,
           bonus_points = EXCLUDED.bonus_points,
           discount_pct = EXCLUDED.discount_pct
       RETURNING loyalty_id, client_id, tier, bonus_points, discount_pct`,
      [clientId, nextTier, nextBonus, nextDiscount],
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'CLIENT_LOYALTY_UPDATED',
      entity: 'loyalty_accounts',
      details: { clientId, tier: nextTier, bonusPoints: nextBonus, discountPct: nextDiscount },
      ip,
    });

    return rows[0];
  }

  async getClientById(clientId: string, currentUser: AuthUser) {
    this.assertClientAccess(clientId, currentUser);

    const { rows } = await this.db.query(
      `SELECT c.client_id, c.user_id, c.full_name, c.phone, c.email,
              c.client_type, c.lead_source, c.pd_consent, c.created_at,
              la.tier AS loyalty_tier, la.bonus_points, la.discount_pct
       FROM clients c
       LEFT JOIN loyalty_accounts la ON la.client_id = c.client_id
       WHERE c.client_id = $1`,
      [clientId],
    );
    if (!rows[0]) {
      throw new NotFoundException('Карточка клиента не найдена');
    }
    return rows[0];
  }

  async updateClient(clientId: string, dto: UpdateClientDto, currentUser: AuthUser, ip?: string) {
    const emailSet = dto.email !== undefined;
    const normalizedEmail = dto.email?.trim() ? dto.email.trim() : null;

    const { rows } = await this.db.query(
      `UPDATE clients
       SET full_name = COALESCE($1, full_name),
           phone = COALESCE($2, phone),
           email = CASE WHEN $3::boolean THEN $4 ELSE email END,
           client_type = COALESCE($5, client_type)
       WHERE client_id = $6
       RETURNING *`,
      [
        dto.fullName?.trim() ?? null,
        dto.phone?.trim() ?? null,
        emailSet,
        normalizedEmail,
        dto.clientType ?? null,
        clientId,
      ],
    );

    if (!rows[0]) {
      throw new NotFoundException('Карточка клиента не найдена');
    }

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'CLIENT_UPDATED',
      entity: 'clients',
      details: { clientId, changes: dto },
      ip,
    });

    return rows[0];
  }

  async deleteClient(clientId: string, currentUser: AuthUser, ip?: string) {
    const { rowCount } = await this.db.query(`DELETE FROM clients WHERE client_id = $1`, [clientId]);
    if (!rowCount) {
      throw new NotFoundException('Карточка клиента не найдена');
    }

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'CLIENT_DELETED',
      entity: 'clients',
      details: { clientId },
      ip,
    });

    return { message: 'Карточка клиента удалена' };
  }

  async getInteractions(clientId: string, currentUser: AuthUser) {
    this.assertClientAccess(clientId, currentUser);

    if (currentUser.role === 'manager' || currentUser.role === 'rop') {
      this.notificationGateway.markPushesReadByClient?.(clientId);
    }

    const { rows } = await this.db.query(
      `SELECT i.interaction_id, i.client_id, i.manager_id, i.channel, i.content, i.created_at,
              u.login_or_phone AS manager_login
       FROM interactions i
       LEFT JOIN users u ON u.user_id = i.manager_id
       WHERE i.client_id = $1
       ORDER BY i.created_at ASC`,
      [clientId],
    );
    return rows;
  }

  async addInteraction(clientId: string, dto: CreateInteractionDto, currentUser: AuthUser) {
    this.assertClientAccess(clientId, currentUser);

    const managerId = currentUser.role === 'manager' || currentUser.role === 'rop' ? currentUser.userId : null;
    const { rows } = await this.db.query(
      `INSERT INTO interactions (client_id, manager_id, channel, content)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [clientId, managerId, dto.channel, dto.content.trim()],
    );

    if (managerId) {
      if (dto.channel !== 'note') {
        const noticeChannel =
          dto.channel === 'vk' || dto.channel === 'sms' || dto.channel === 'email'
            ? dto.channel
            : 'sms';
        const prefix =
          dto.channel === 'call'
            ? 'Исходящий звонок / сообщение по телефону'
            : 'Новое сообщение от менеджера';
        await this.notificationGateway.sendClientNotice(
          clientId,
          noticeChannel,
          `${prefix}: ${dto.content.trim()}`,
        );
      }
    } else {
      await this.notificationGateway.sendManagerPush(
        'Сообщение от клиента',
        dto.content.trim(),
        clientId,
      );
    }

    return rows[0];
  }

  getManagerPushes() {
    return this.notificationGateway.getManagerPushes();
  }

  markPushRead(id: string) {
    this.notificationGateway.markPushRead(id);
    return { status: 'ok' };
  }

  private assertClientAccess(clientId: string, currentUser: AuthUser): void {
    if (currentUser.role === 'client' && currentUser.clientId !== clientId) {
      throw new ForbiddenException('Доступ к чужой карточке клиента запрещён (IDOR protection)');
    }
  }
}
