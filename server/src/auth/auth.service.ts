import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '../common/decorators/roles.decorator';
import { DatabaseService } from '../database/database.service';
import {
  INotificationGateway,
  NOTIFICATION_GATEWAY,
} from '../stubs/interfaces/notification-gateway.interface';
import {
  IVkLeadGateway,
  VK_LEAD_GATEWAY,
} from '../stubs/interfaces/vk-lead-gateway.interface';
import {
  ClientLoginDto,
  RefreshTokenDto,
  RegisterClientDto,
  RequestOtpDto,
  StaffLoginDto,
  VerifyOtpDto,
  VkLoginDto,
} from './dto/auth.dto';
import { JwtPayload } from './strategies/jwt.strategy';

interface UserRow {
  user_id: string;
  login_or_phone: string;
  password_hash: string | null;
  vk_id: string | null;
  role_name: UserRole;
  client_id: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly otpStore = new Map<string, { code: string; expiresAt: number }>();

  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    @Inject(VK_LEAD_GATEWAY) private readonly vkGateway: IVkLeadGateway,
    @Inject(NOTIFICATION_GATEWAY) private readonly notificationGateway: INotificationGateway,
  ) {}

  async registerClient(dto: RegisterClientDto, ip?: string) {
    if (dto.pdConsent !== true) {
      throw new BadRequestException('Необходимо согласие на обработку персональных данных (ФЗ-152)');
    }

    const phone = dto.phone.trim();
    const email = dto.email?.trim() ? dto.email.trim().toLowerCase() : null;
    const fullName = dto.fullName.trim();

    const existingUser = await this.db.query<{ user_id: string }>(
      `SELECT user_id FROM users WHERE login_or_phone = $1 LIMIT 1`,
      [phone],
    );
    if (existingUser.rows[0]) {
      throw new ConflictException('Пользователь с таким номером телефона уже зарегистрирован');
    }

    if (email) {
      const existingEmail = await this.db.query<{ client_id: string }>(
        `SELECT client_id FROM clients WHERE LOWER(email) = $1 AND user_id IS NOT NULL LIMIT 1`,
        [email],
      );
      if (existingEmail.rows[0]) {
        throw new ConflictException('Пользователь с таким email уже зарегистрирован');
      }
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const createdUser = await this.db.transaction<UserRow>(async (tx) => {
      const roleRes = await tx.query<{ role_id: string }>(
        `SELECT role_id FROM roles WHERE name = 'client'`,
      );
      const roleId = roleRes.rows[0]?.role_id;
      if (!roleId) {
        throw new BadRequestException('Роль client не инициализирована в БД');
      }

      const userRes = await tx.query<{ user_id: string }>(
        `INSERT INTO users (role_id, login_or_phone, password_hash)
         VALUES ($1, $2, $3)
         RETURNING user_id`,
        [roleId, phone, passwordHash],
      );
      const userId = userRes.rows[0].user_id;

      const existingLead = await tx.query<{ client_id: string }>(
        `SELECT client_id FROM clients WHERE phone = $1 AND user_id IS NULL LIMIT 1`,
        [phone],
      );

      let clientId: string;
      if (existingLead.rows[0]) {
        clientId = existingLead.rows[0].client_id;
        await tx.query(
          `UPDATE clients
           SET user_id = $1,
               full_name = $2,
               email = COALESCE($3, email)
           WHERE client_id = $4`,
          [userId, fullName, email, clientId],
        );
      } else {
        const clientRes = await tx.query<{ client_id: string }>(
          `INSERT INTO clients (user_id, full_name, phone, email, client_type, lead_source, pd_consent)
           VALUES ($1, $2, $3, $4, 'lead', 'site', TRUE)
           RETURNING client_id`,
          [userId, fullName, phone, email],
        );
        clientId = clientRes.rows[0].client_id;
      }

      await tx.query(
        `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
         VALUES ($1, 'Standard', 0, 0)
         ON CONFLICT (client_id) DO NOTHING`,
        [clientId],
      );

      return {
        user_id: userId,
        login_or_phone: phone,
        password_hash: passwordHash,
        vk_id: null,
        role_name: 'client' as UserRole,
        client_id: clientId,
      };
    });

    await this.notificationGateway.sendClientNotice(
      createdUser.client_id!,
      'sms',
      `Добро пожаловать, ${fullName}! Ваш личный кабинет в Car DealerShip CRM создан.`,
    );

    await this.auditService.log({
      userId: createdUser.user_id,
      action: 'AUTH_CLIENT_REGISTERED',
      entity: 'users',
      details: {
        phone,
        email,
        pdConsent: true,
        consentVersion: 'v1.0',
        consentedAt: new Date().toISOString(),
      },
      ip,
    });

    return this.buildAuthResponse(createdUser);
  }

  async clientLogin(dto: ClientLoginDto, ip?: string) {
    const identifier = dto.loginOrPhone.trim();
    const { rows } = await this.db.query<UserRow>(
      `SELECT u.user_id, u.login_or_phone, u.password_hash, u.vk_id,
              r.name AS role_name, c.client_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN clients c ON c.user_id = u.user_id
       WHERE r.name = 'client'
         AND (u.login_or_phone = $1 OR (c.email IS NOT NULL AND LOWER(c.email) = LOWER($1)))
       LIMIT 1`,
      [identifier],
    );

    const user = rows[0];
    if (!user || !user.password_hash) {
      await this.auditService.log({
        action: 'AUTH_CLIENT_LOGIN_FAILED',
        entity: 'users',
        details: { loginOrPhone: identifier },
        ip,
      });
      throw new UnauthorizedException('Неверный телефон/email или пароль');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!isPasswordValid) {
      await this.auditService.log({
        userId: user.user_id,
        action: 'AUTH_CLIENT_LOGIN_FAILED',
        entity: 'users',
        details: { loginOrPhone: identifier },
        ip,
      });
      throw new UnauthorizedException('Неверный телефон/email или пароль');
    }

    await this.auditService.log({
      userId: user.user_id,
      action: 'AUTH_CLIENT_LOGIN_SUCCESS',
      entity: 'users',
      details: { role: user.role_name },
      ip,
    });

    return this.buildAuthResponse(user);
  }

  async staffLogin(dto: StaffLoginDto, ip?: string) {
    const { rows } = await this.db.query<UserRow>(
      `SELECT u.user_id, u.login_or_phone, u.password_hash, u.vk_id,
              r.name AS role_name, c.client_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN clients c ON c.user_id = u.user_id
       WHERE u.login_or_phone = $1`,
      [dto.login.trim()],
    );

    const user = rows[0];
    if (!user || !user.password_hash || (user.role_name !== 'manager' && user.role_name !== 'rop')) {
      await this.auditService.log({
        action: 'AUTH_STAFF_FAILED',
        entity: 'users',
        details: { login: dto.login },
        ip,
      });
      throw new UnauthorizedException('Неверный логин или пароль сотрудника');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!isPasswordValid) {
      await this.auditService.log({
        userId: user.user_id,
        action: 'AUTH_STAFF_FAILED',
        entity: 'users',
        details: { login: dto.login },
        ip,
      });
      throw new UnauthorizedException('Неверный логин или пароль сотрудника');
    }

    await this.auditService.log({
      userId: user.user_id,
      action: 'AUTH_STAFF_SUCCESS',
      entity: 'users',
      details: { role: user.role_name },
      ip,
    });

    return this.buildAuthResponse(user);
  }

  async requestOtp(dto: RequestOtpDto) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.otpStore.set(dto.phone, {
      code,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
    this.logger.log(`[OTP Stub] Код для ${dto.phone}: ${code} (также доступен демо-код 123456)`);

    return {
      message: 'OTP-код отправлен через SMS-заглушку (для демо-проверки также подходит код 123456)',
      demoCode: code,
    };
  }

  async verifyOtp(dto: VerifyOtpDto, ip?: string) {
    const stored = this.otpStore.get(dto.phone);
    const isDemoCode = dto.code === '123456';
    const isValidStored = stored && stored.code === dto.code && stored.expiresAt >= Date.now();

    if (!isDemoCode && !isValidStored) {
      await this.auditService.log({
        action: 'AUTH_OTP_FAILED',
        entity: 'users',
        details: { phone: dto.phone },
        ip,
      });
      throw new UnauthorizedException('Неверный или просроченный OTP-код');
    }

    this.otpStore.delete(dto.phone);
    const user = await this.findOrCreateClientUser({
      phone: dto.phone,
      fullName: dto.fullName || 'Покупатель автосалона',
      leadSource: 'site',
      pdConsent: dto.pdConsent ?? true,
    });

    await this.notificationGateway.sendClientNotice(
      user.client_id!,
      'sms',
      'Вы успешно вошли в личный кабинет Car DealerShip CRM.',
    );

    await this.auditService.log({
      userId: user.user_id,
      action: 'AUTH_CLIENT_OTP_SUCCESS',
      entity: 'users',
      details: { phone: dto.phone },
      ip,
    });

    return this.buildAuthResponse(user);
  }

  async vkLogin(dto: VkLoginDto, ip?: string) {
    const profile = this.vkGateway.verifyVkAuth(dto.code);
    const user = await this.findOrCreateClientUser({
      phone: profile.phone,
      fullName: profile.fullName,
      vkId: profile.vkId,
      leadSource: 'vk',
      pdConsent: true,
    });

    await this.auditService.log({
      userId: user.user_id,
      action: 'AUTH_CLIENT_VK_SUCCESS',
      entity: 'users',
      details: { vkId: profile.vkId },
      ip,
    });

    return this.buildAuthResponse(user);
  }

  async refresh(dto: RefreshTokenDto) {
    try {
      const refreshSecret = this.configService.get<string>(
        'JWT_REFRESH_SECRET',
        'changeme_super_secret_refresh_key_32chars',
      );
      const payload = await this.jwtService.verifyAsync<JwtPayload>(dto.refreshToken, {
        secret: refreshSecret,
      });

      const { rows } = await this.db.query<UserRow>(
        `SELECT u.user_id, u.login_or_phone, u.password_hash, u.vk_id,
                r.name AS role_name, c.client_id
         FROM users u
         JOIN roles r ON r.role_id = u.role_id
         LEFT JOIN clients c ON c.user_id = u.user_id
         WHERE u.user_id = $1`,
        [payload.sub],
      );

      if (!rows[0]) {
        throw new UnauthorizedException('Пользователь не найден');
      }
      return this.buildAuthResponse(rows[0]);
    } catch {
      throw new UnauthorizedException('Недействительный refresh-токен');
    }
  }

  async getProfile(currentUser: AuthUser) {
    const { rows } = await this.db.query(
      `SELECT u.user_id, u.login_or_phone, u.vk_id, u.created_at, r.name AS role,
              c.client_id, c.full_name, c.phone, c.email, c.client_type, c.lead_source
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN clients c ON c.user_id = u.user_id
       WHERE u.user_id = $1`,
      [currentUser.userId],
    );

    if (!rows[0]) {
      throw new UnauthorizedException('Учётная запись не найдена');
    }
    return rows[0];
  }

  /**
   * Полное удаление учётной записи и персональных данных (требование ФСТЭК №7 и ФЗ-152).
   */
  async deleteMe(currentUser: AuthUser, ip?: string) {
    await this.auditService.log({
      userId: currentUser.userId,
      action: 'DELETE_PERSONAL_DATA',
      entity: 'users',
      details: { loginOrPhone: currentUser.loginOrPhone },
      ip,
    });

    await this.db.transaction(async (tx) => {
      if (currentUser.clientId) {
        await tx.query(`DELETE FROM clients WHERE client_id = $1`, [currentUser.clientId]);
      }
      await tx.query(`DELETE FROM users WHERE user_id = $1`, [currentUser.userId]);
    });

    return { message: 'Учётная запись и персональные данные полностью удалены' };
  }

  private async findOrCreateClientUser(params: {
    phone: string;
    fullName: string;
    vkId?: string;
    leadSource: 'site' | 'vk' | 'call';
    pdConsent: boolean;
  }): Promise<UserRow> {
    if (!params.pdConsent) {
      throw new BadRequestException('Необходимо согласие на обработку персональных данных (ФЗ-152)');
    }

    const existing = await this.db.query<UserRow>(
      `SELECT u.user_id, u.login_or_phone, u.password_hash, u.vk_id,
              r.name AS role_name, c.client_id
       FROM users u
       JOIN roles r ON r.role_id = u.role_id
       LEFT JOIN clients c ON c.user_id = u.user_id
       WHERE u.login_or_phone = $1 OR ($2::text IS NOT NULL AND u.vk_id = $2)`,
      [params.phone, params.vkId ?? null],
    );

    if (existing.rows[0]) {
      return existing.rows[0];
    }

    return this.db.transaction(async (tx) => {
      const roleRes = await tx.query<{ role_id: string }>(
        `SELECT role_id FROM roles WHERE name = 'client'`,
      );
      const roleId = roleRes.rows[0]?.role_id;
      if (!roleId) {
        throw new BadRequestException('Роль client не инициализирована в БД');
      }

      const userRes = await tx.query<{ user_id: string }>(
        `INSERT INTO users (role_id, login_or_phone, vk_id)
         VALUES ($1, $2, $3)
         RETURNING user_id`,
        [roleId, params.phone, params.vkId ?? null],
      );
      const userId = userRes.rows[0].user_id;

      // Привязываем существующую карточку лида по телефону или создаём новую
      const existingClient = await tx.query<{ client_id: string }>(
        `SELECT client_id FROM clients WHERE phone = $1 AND user_id IS NULL LIMIT 1`,
        [params.phone],
      );

      let clientId: string;
      if (existingClient.rows[0]) {
        clientId = existingClient.rows[0].client_id;
        await tx.query(`UPDATE clients SET user_id = $1 WHERE client_id = $2`, [userId, clientId]);
      } else {
        const clientRes = await tx.query<{ client_id: string }>(
          `INSERT INTO clients (user_id, full_name, phone, client_type, lead_source, pd_consent)
           VALUES ($1, $2, $3, 'lead', $4, TRUE)
           RETURNING client_id`,
          [userId, params.fullName, params.phone, params.leadSource],
        );
        clientId = clientRes.rows[0].client_id;
      }

      await tx.query(
        `INSERT INTO loyalty_accounts (client_id, tier, bonus_points, discount_pct)
         VALUES ($1, 'Standard', 0, 0)
         ON CONFLICT (client_id) DO NOTHING`,
        [clientId],
      );

      return {
        user_id: userId,
        login_or_phone: params.phone,
        password_hash: null,
        vk_id: params.vkId ?? null,
        role_name: 'client' as UserRole,
        client_id: clientId,
      };
    });
  }

  private async buildAuthResponse(user: UserRow) {
    const payload: JwtPayload = {
      sub: user.user_id,
      role: user.role_name,
      loginOrPhone: user.login_or_phone,
      clientId: user.client_id,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>(
        'JWT_REFRESH_SECRET',
        'changeme_super_secret_refresh_key_32chars',
      ),
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
    });

    return {
      accessToken,
      refreshToken,
      user: {
        userId: user.user_id,
        role: user.role_name,
        loginOrPhone: user.login_or_phone,
        clientId: user.client_id,
      },
    };
  }
}
