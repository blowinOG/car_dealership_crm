import { Module } from '@nestjs/common';
import { LoyaltyWarrantyModule } from '../loyalty-warranty/loyalty-warranty.module';
import { DealKanbanService } from './deal-kanban.service';
import { DealsController } from './deals.controller';

@Module({
  imports: [LoyaltyWarrantyModule],
  controllers: [DealsController],
  providers: [DealKanbanService],
  exports: [DealKanbanService],
})
export class DealsModule {}
