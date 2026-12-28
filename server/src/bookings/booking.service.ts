import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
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
import { CreateBookingDto } from './dto/bookings.dto';

export interface BookingRow {
  booking_id: string;
  client_id: string;
  vehicle_vin: string;
  created_at: string;
  expires_at: string;
  status: 'active' | 'confirmed' | 'expired' | 'cancelled';
  client_name?: string;
  client_phone?: string;
}

@Injectable()
export class BookingService {
  private readonly logger = new Logger(BookingService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly auditService: AuditService,
    @Inject(CATALOG_GATEWAY) private readonly catalogGateway: ICatalogGateway,
    @Inject(NOTIFICATION_GATEWAY) private readonly notificationGateway: INotificationGateway,
  ) {}

  async createBooking(dto: CreateBookingDto, currentUser: AuthUser, ip?: string) {
    if (!currentUser.clientId) {
      throw new BadRequestException('Бронирование доступно только авторизованному клиенту');
    }

    const vin = dto.vehicleVin.trim().toUpperCase();
    const vehicle = this.catalogGateway.getByVin(vin);
    if (!vehicle) {
      throw new NotFoundException(`Автомобиль с VIN ${vin} не найден в каталоге`);
    }
    if (vehicle.stockStatus !== 'available') {
      throw new ConflictException(`Автомобиль ${vehicle.brand} ${vehicle.model} уже недоступен для бронирования (${vehicle.stockStatus})`);
    }

    const booking = await this.db.transaction(async (tx) => {
      const existingActive = await tx.query<{ booking_id: string }>(
        `SELECT booking_id FROM bookings WHERE vehicle_vin = $1 AND status = 'active' LIMIT 1`,
        [vin],
      );
      if (existingActive.rows[0]) {
        throw new ConflictException('На данный автомобиль уже оформлена активная бронь');
      }

      const inserted = await tx.query<BookingRow>(
        `INSERT INTO bookings (client_id, vehicle_vin, expires_at, status)
         VALUES ($1, $2, NOW() + INTERVAL '24 hours', 'active')
         RETURNING *`,
        [currentUser.clientId, vin],
      );
      const createdBooking = inserted.rows[0];

      // Создаём или обновляем сделку в Канбане на этап "Бронь/Оплата"
      const existingDeal = await tx.query<{ deal_id: string }>(
        `SELECT deal_id FROM deals
         WHERE client_id = $1 AND vehicle_vin = $2 AND stage <> 'delivered'
         LIMIT 1`,
        [currentUser.clientId, vin],
      );

      if (existingDeal.rows[0]) {
        await tx.query(
          `UPDATE deals
           SET booking_id = $1, stage = 'booking_payment', amount = $2
           WHERE deal_id = $3`,
          [createdBooking.booking_id, vehicle.price, existingDeal.rows[0].deal_id],
        );
      } else {
        await tx.query(
          `INSERT INTO deals (client_id, booking_id, vehicle_vin, stage, amount)
           VALUES ($1, $2, $3, 'booking_payment', $4)`,
          [currentUser.clientId, createdBooking.booking_id, vin, vehicle.price],
        );
      }

      return createdBooking;
    });

    this.catalogGateway.setVinStatus(vin, 'reserved');

    await this.notificationGateway.sendClientNotice(
      currentUser.clientId,
      'sms',
      `Автомобиль ${vehicle.brand} ${vehicle.model} (VIN ${vin}) забронирован за вами на 24 часа.`,
    );
    await this.notificationGateway.sendManagerPush(
      'Новое онлайн-бронирование',
      `Клиент забронировал ${vehicle.brand} ${vehicle.model} (${vin}) на 24 часа.`,
      currentUser.clientId,
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'BOOKING_CREATED',
      entity: 'bookings',
      details: { bookingId: booking.booking_id, vehicleVin: vin },
      ip,
    });

    return {
      ...booking,
      vehicle,
    };
  }

  async listBookings(currentUser: AuthUser) {
    const isClient = currentUser.role === 'client';
    if (isClient && !currentUser.clientId) {
      return [];
    }

    const { rows } = await this.db.query<BookingRow>(
      `SELECT b.*, c.full_name AS client_name, c.phone AS client_phone
       FROM bookings b
       JOIN clients c ON c.client_id = b.client_id
       ${isClient ? 'WHERE b.client_id = $1' : ''}
       ORDER BY b.created_at DESC`,
      isClient ? [currentUser.clientId] : [],
    );

    return rows.map((row) => ({
      ...row,
      vehicle: this.catalogGateway.getByVin(row.vehicle_vin),
    }));
  }

  async cancelBooking(bookingId: string, currentUser: AuthUser, ip?: string) {
    const { rows } = await this.db.query<BookingRow>(
      `SELECT * FROM bookings WHERE booking_id = $1`,
      [bookingId],
    );
    const booking = rows[0];
    if (!booking) {
      throw new NotFoundException('Бронь не найдена');
    }

    if (currentUser.role === 'client' && booking.client_id !== currentUser.clientId) {
      throw new ForbiddenException('Нельзя отменить чужую бронь (IDOR protection)');
    }

    if (booking.status !== 'active') {
      throw new BadRequestException(`Нельзя отменить бронь в статусе ${booking.status}`);
    }

    await this.db.query(
      `UPDATE bookings SET status = 'cancelled' WHERE booking_id = $1`,
      [bookingId],
    );
    this.catalogGateway.setVinStatus(booking.vehicle_vin, 'available');

    await this.notificationGateway.sendClientNotice(
      booking.client_id,
      'sms',
      `Бронь на автомобиль (VIN ${booking.vehicle_vin}) отменена.`,
    );

    await this.auditService.log({
      userId: currentUser.userId,
      action: 'BOOKING_CANCELLED',
      entity: 'bookings',
      details: { bookingId, vehicleVin: booking.vehicle_vin },
      ip,
    });

    return { message: 'Бронь успешно отменена', bookingId };
  }

  /**
   * Планировщик автоотмены броней по истечении 24 часов.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async handleScheduledExpiration(): Promise<void> {
    await this.cancelExpiredBookings();
  }

  async cancelExpiredBookings(forceBookingId?: string): Promise<{ expiredCount: number; vins: string[] }> {
    if (forceBookingId) {
      await this.db.query(
        `UPDATE bookings
         SET expires_at = NOW() - INTERVAL '1 minute'
         WHERE booking_id = $1 AND status = 'active'`,
        [forceBookingId],
      );
    }

    const { rows } = await this.db.query<BookingRow>(
      `UPDATE bookings
       SET status = 'expired'
       WHERE status = 'active' AND expires_at <= NOW()
       RETURNING *`,
    );

    const vins: string[] = [];
    for (const row of rows) {
      vins.push(row.vehicle_vin);
      this.catalogGateway.setVinStatus(row.vehicle_vin, 'available');
      await this.notificationGateway.sendClientNotice(
        row.client_id,
        'vk',
        `Срок бронирования (24 ч) для автомобиля VIN ${row.vehicle_vin} истёк. Автомобиль возвращён в продажу.`,
      );
      await this.notificationGateway.sendManagerPush(
        'Автоотмена брони (24 ч)',
        `Бронь #${row.booking_id.slice(0, 8)} истекла, VIN ${row.vehicle_vin} снова доступен.`,
      );
    }

    if (rows.length > 0) {
      this.logger.log(`Автоматически отменено просроченных броней: ${rows.length}`);
    }

    return { expiredCount: rows.length, vins };
  }
}
