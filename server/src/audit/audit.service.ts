import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  entity: string;
  details?: Record<string, unknown>;
  ip?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly db: DatabaseService) {}

  /**
   * Регистрирует события информационной безопасности в таблице audit_logs (требование ФСТЭК №4).
   */
  async log(input: AuditLogInput): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO audit_logs (user_id, action, entity, details, ip)
         VALUES ($1, $2, $3, $4::jsonb, $5)`,
        [
          input.userId ?? null,
          input.action,
          input.entity,
          JSON.stringify(input.details ?? {}),
          input.ip ?? null,
        ],
      );
    } catch (err) {
      // Ошибка аудита не должна ронять основной запрос, если БД временно недоступна
      this.logger.warn(`Audit log failed (${input.action}): ${(err as Error).message}`);
    }
  }
}
