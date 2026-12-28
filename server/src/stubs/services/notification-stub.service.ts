import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DatabaseService } from '../../database/database.service';
import {
  INotificationGateway,
  ManagerPushItem,
  NoticeChannel,
} from '../interfaces/notification-gateway.interface';

@Injectable()
export class NotificationStubService implements INotificationGateway {
  private readonly logger = new Logger(NotificationStubService.name);
  private readonly pushQueue: ManagerPushItem[] = [];

  constructor(private readonly db: DatabaseService) {}

  async sendClientNotice(
    clientId: string,
    channel: NoticeChannel,
    message: string,
  ): Promise<boolean> {
    this.logger.log(`[NotificationStub -> ${channel.toUpperCase()}] client=${clientId}: ${message}`);
    try {
      await this.db.query(
        `INSERT INTO notifications (client_id, channel, message, delivery_status)
         VALUES ($1, $2, $3, 'delivered')`,
        [clientId, channel, message],
      );
      return true;
    } catch (err) {
      this.logger.warn(`Failed to persist stub notification: ${(err as Error).message}`);
      return false;
    }
  }

  async sendManagerPush(title: string, message: string, clientId?: string): Promise<void> {
    const item: ManagerPushItem = {
      id: randomUUID(),
      title,
      message,
      createdAt: new Date().toISOString(),
      read: false,
      clientId,
    };
    this.pushQueue.unshift(item);
    if (this.pushQueue.length > 50) {
      this.pushQueue.pop();
    }
    this.logger.log(`[ManagerPUSH] ${title}: ${message}`);
  }

  getManagerPushes(): ManagerPushItem[] {
    return [...this.pushQueue];
  }

  markPushRead(id: string): void {
    const found = this.pushQueue.find((p) => p.id === id);
    if (found) {
      found.read = true;
    }
  }

  markPushesReadByClient(clientId: string): number {
    let count = 0;
    for (const item of this.pushQueue) {
      if (item.clientId === clientId && !item.read) {
        item.read = true;
        count += 1;
      }
    }
    return count;
  }
}
