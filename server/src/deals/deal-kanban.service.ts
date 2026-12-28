import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { DatabaseService } from '../database/database.service';
import { LoyaltyWarrantyService } from '../loyalty-warranty/loyalty-warranty.service';
import {
  CATALOG_GATEWAY,
  ICatalogGateway,
} from '../stubs/interfaces/catalog-gateway.interface';
import {
  INotificationGateway,
  NOTIFICATION_GATEWAY,
} from '../stubs/interfaces/notification-gateway.interface';
import { CreateDealDto, DEAL_STAGES, DealStage, MoveDealStageDto } from './dto/deals.dto';

interface DealRow {
  deal_id: string;
  client_id: string;
  manager_id: string | null;
  booking_id: string | null;
  vehicle_vin: string;
  stage: DealStage;
  amount: number;
  created_at: string;
  client_name: string;
  client_phone: string;
  client_type: string;
  lead_source: string;
  manager_login: string | null;
}

const STAGE_TITLES: Record<DealStage, string> = {
  new_lead: 'Новый лид',
  qualified: 'Квалифицирован',
  test_drive: 'Тест-драйв',
  booking_payment: 'Бронь / Оплата',
  preparation: 'Подготовка авто',
  delivered: 'Выдан / Успешно',
};

@Injectable()
export class DealKanbanService implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService,
    private readonly loyaltyService: LoyaltyWarrantyService,
    @Inject(CATALOG_GATEWAY) private readonly catalogGateway: ICatalogGateway,
    @Inject(NOTIFICATION_GATEWAY) private readonly notificationGateway: INotificationGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const pendingBookingDeals = await this.db.query<{
        deal_id: string;
        client_id: string;
        vehicle_vin: string;
      }>(
        `SELECT deal_id, client_id, vehicle_vin
         FROM deals
         WHERE stage = 'booking_payment' AND booking_id IS NULL`,
      );

      for (const deal of pendingBookingDeals.rows) {
        const bookingRes = await this.db.query<{ booking_id: string }>(
          `INSERT INTO bookings (client_id, vehicle_vin, expires_at, status)
           VALUES ($1, $2, NOW() + INTERVAL '24 hours', 'active')
           RETURNING booking_id`,
          [deal.client_id, deal.vehicle_vin],
        );
        await this.db.query(
          `UPDATE deals SET booking_id = $1 WHERE deal_id = $2`,
          [bookingRes.rows[0].booking_id, deal.deal_id],
        );
        this.catalogGateway.setVinStatus(deal.vehicle_vin, 'reserved');
      }

      const activeBookings = await this.db.query<{ vehicle_vin: string }>(
        `SELECT vehicle_vin FROM bookings WHERE status = 'active'`,
      );
      for (const b of activeBookings.rows) {
        this.catalogGateway.setVinStatus(b.vehicle_vin, 'reserved');
      }
    } catch {
      /* ignore in unit tests */
    }
  }

  async getKanbanBoard() {
    const { rows } = await this.db.query<DealRow>(
      `SELECT d.deal_id, d.client_id, d.manager_id, d.booking_id, d.vehicle_vin,
              d.stage, d.amount::float8 AS amount, d.created_at,
              c.full_name AS client_name, c.phone AS client_phone,
              c.client_type, c.lead_source,
              u.login_or_phone AS manager_login
       FROM deals d
       JOIN clients c ON c.client_id = d.client_id
       LEFT JOIN users u ON u.user_id = d.manager_id
       ORDER BY d.created_at DESC`,
    );

    const columns = DEAL_STAGES.map((stage) => ({
      stage,
      title: STAGE_TITLES[stage],
      items: rows
        .filter((r) => r.stage === stage)
        .map((r) => ({
          ...r,
          vehicle: this.catalogGateway.getByVin(r.vehicle_vin),
        })),
    }));

    return { columns };
  }

  async createDeal(dto: CreateDealDto, currentUser: AuthUser, ip?: string) {
    const vin = dto.vehicleVin.trim().toUpperCase();
    const vehicle = this.catalogGateway.getByVin(vin);
    if (!vehicle) {
      throw new NotFoundException(`Автомобиль с VIN ${vin} не найден в каталоге`);
    }

    const clientCheck = await this.db.query<{ client_id: string }>(
      `SELECT client_id FROM clients WHERE client_id = $1`,
      [dto.clientId],
    );
    if (!clientCheck.rows[0]) {
      throw new NotFoundException('Клиент не найден');
    }

    const amount = dto.amount ?? vehicle.price;
    const { rows } = await this.db.query(
      `INSERT INTO deals (client_id, manager_id, vehicle_vin, stage, amount)
       VALUES ($1, $2, $3, 'new_lead', $4)
       RETURNING deal_id, client_id, manager_id, booking_id, vehicle_vin, stage, amount::float8 AS amount, created_at`,
      [dto.clientId, currentUser.userId, vin, amount],
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'DEAL_CREATED',
      entity: 'deals',
      details: { dealId: rows[0].deal_id, clientId: dto.clientId, vehicleVin: vin },
      ip,
    });

    return {
      ...rows[0],
      vehicle,
    };
  }

  async moveDealStage(
    dealId: string,
    dto: MoveDealStageDto,
    currentUser: AuthUser,
    ip?: string,
  ) {
    const outcome = await this.db.transaction(async (tx) => {
      const existingRes = await tx.query<{
        deal_id: string;
        client_id: string;
        booking_id: string | null;
        vehicle_vin: string;
        stage: DealStage;
        amount: number;
      }>(
        `SELECT deal_id, client_id, booking_id, vehicle_vin, stage, amount::float8 AS amount
         FROM deals WHERE deal_id = $1 FOR UPDATE`,
        [dealId],
      );

      const deal = existingRes.rows[0];
      if (!deal) {
        throw new NotFoundException('Сделка не найдена');
      }

      if (deal.stage === 'delivered' && dto.stage !== 'delivered') {
        throw new BadRequestException('Нельзя откатить уже выданную сделку');
      }

      const updatedRes = await tx.query(
        `UPDATE deals
         SET stage = $1,
             manager_id = COALESCE(manager_id, $2)
         WHERE deal_id = $3
         RETURNING deal_id, client_id, manager_id, booking_id, vehicle_vin, stage, amount::float8 AS amount, created_at`,
        [dto.stage, currentUser.userId, dealId],
      );

      let loyaltyResult = null;
      let effectiveBookingId = deal.booking_id;

      if (dto.stage === 'booking_payment' && deal.stage !== 'booking_payment') {
        let hasActiveBooking = false;
        if (deal.booking_id) {
          const bRes = await tx.query<{ status: string }>(
            `SELECT status FROM bookings WHERE booking_id = $1`,
            [deal.booking_id],
          );
          hasActiveBooking = bRes.rows[0]?.status === 'active';
        }
        if (!hasActiveBooking) {
          const newBooking = await tx.query<{ booking_id: string }>(
            `INSERT INTO bookings (client_id, vehicle_vin, expires_at, status)
             VALUES ($1, $2, NOW() + INTERVAL '24 hours', 'active')
             RETURNING booking_id`,
            [deal.client_id, deal.vehicle_vin],
          );
          effectiveBookingId = newBooking.rows[0].booking_id;
          await tx.query(
            `UPDATE deals SET booking_id = $1 WHERE deal_id = $2`,
            [effectiveBookingId, dealId],
          );
        }
      } else if (
        deal.stage === 'booking_payment' &&
        ['new_lead', 'qualified', 'test_drive'].includes(dto.stage) &&
        deal.booking_id
      ) {
        await tx.query(
          `UPDATE bookings SET status = 'cancelled' WHERE booking_id = $1 AND status = 'active'`,
          [deal.booking_id],
        );
        await tx.query(`UPDATE deals SET booking_id = NULL WHERE deal_id = $1`, [dealId]);
        effectiveBookingId = null;
      }

      if (dto.stage === 'delivered' && deal.stage !== 'delivered') {
        if (effectiveBookingId) {
          await tx.query(
            `UPDATE bookings SET status = 'confirmed' WHERE booking_id = $1`,
            [effectiveBookingId],
          );
        }

        loyaltyResult = await this.loyaltyService.evaluateDealCompletion(tx, {
          dealId: deal.deal_id,
          clientId: deal.client_id,
          amount: Number(deal.amount),
        });
      }

      return {
        deal: { ...updatedRes.rows[0], booking_id: effectiveBookingId },
        previousStage: deal.stage,
        loyaltyResult,
      };
    });

    if (dto.stage === 'booking_payment' && outcome.previousStage !== 'booking_payment') {
      this.catalogGateway.setVinStatus(outcome.deal.vehicle_vin, 'reserved');
    } else if (
      outcome.previousStage === 'booking_payment' &&
      ['new_lead', 'qualified', 'test_drive'].includes(dto.stage)
    ) {
      const stillActive = await this.db.query<{ booking_id: string }>(
        `SELECT booking_id FROM bookings WHERE vehicle_vin = $1 AND status = 'active' LIMIT 1`,
        [outcome.deal.vehicle_vin],
      );
      if (!stillActive.rows[0]) {
        this.catalogGateway.setVinStatus(outcome.deal.vehicle_vin, 'available');
      }
    }

    if (dto.stage === 'delivered' && outcome.previousStage !== 'delivered') {
      this.catalogGateway.setVinStatus(outcome.deal.vehicle_vin, 'sold');
      const vipNote =
        outcome.loyaltyResult?.tier === 'VIP'
          ? 'Вам присвоен статус VIP и расширенная гарантия!'
          : 'Оформлена стандартная гарантия и начислены бонусы.';
      await this.notificationGateway.sendClientNotice(
        outcome.deal.client_id,
        'sms',
        `Поздравляем с покупкой автомобиля (VIN ${outcome.deal.vehicle_vin})! ${vipNote}`,
      );
    } else {
      await this.notificationGateway.sendClientNotice(
        outcome.deal.client_id,
        'vk',
        `Статус вашей сделки изменён на «${STAGE_TITLES[dto.stage]}».`,
      );
    }

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'DEAL_STAGE_CHANGED',
      entity: 'deals',
      details: {
        dealId,
        from: outcome.previousStage,
        to: dto.stage,
        loyalty: outcome.loyaltyResult,
      },
      ip,
    });

    return outcome;
  }
}
