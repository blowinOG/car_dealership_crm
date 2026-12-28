export type NoticeChannel = 'vk' | 'sms' | 'email' | 'push';

export interface ManagerPushItem {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  clientId?: string;
}

export const NOTIFICATION_GATEWAY = Symbol('NOTIFICATION_GATEWAY');

export interface INotificationGateway {
  sendClientNotice(clientId: string, channel: NoticeChannel, message: string): Promise<boolean>;
  sendManagerPush(title: string, message: string, clientId?: string): Promise<void>;
  getManagerPushes(): ManagerPushItem[];
  markPushRead(id: string): void;
  markPushesReadByClient(clientId: string): number;
}
