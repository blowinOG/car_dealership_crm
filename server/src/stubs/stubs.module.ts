import { Global, Module } from '@nestjs/common';
import { CatalogController } from './controllers/catalog.controller';
import { CATALOG_GATEWAY } from './interfaces/catalog-gateway.interface';
import { NOTIFICATION_GATEWAY } from './interfaces/notification-gateway.interface';
import { VK_LEAD_GATEWAY } from './interfaces/vk-lead-gateway.interface';
import { CatalogStubService } from './services/catalog-stub.service';
import { NotificationStubService } from './services/notification-stub.service';
import { VkApiStubService } from './services/vk-api-stub.service';

@Global()
@Module({
  controllers: [CatalogController],
  providers: [
    { provide: CATALOG_GATEWAY, useClass: CatalogStubService },
    { provide: VK_LEAD_GATEWAY, useClass: VkApiStubService },
    { provide: NOTIFICATION_GATEWAY, useClass: NotificationStubService },
  ],
  exports: [CATALOG_GATEWAY, VK_LEAD_GATEWAY, NOTIFICATION_GATEWAY],
})
export class StubsModule {}
