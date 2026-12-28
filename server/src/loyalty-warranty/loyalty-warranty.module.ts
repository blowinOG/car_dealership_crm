import { Module } from '@nestjs/common';
import { LoyaltyWarrantyController } from './loyalty-warranty.controller';
import { LoyaltyWarrantyService } from './loyalty-warranty.service';

@Module({
  controllers: [LoyaltyWarrantyController],
  providers: [LoyaltyWarrantyService],
  exports: [LoyaltyWarrantyService],
})
export class LoyaltyWarrantyModule {}
