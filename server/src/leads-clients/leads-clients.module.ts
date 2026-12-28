import { Module } from '@nestjs/common';
import { LeadCrmService } from './lead-crm.service';
import { LeadsClientsController } from './leads-clients.controller';

@Module({
  controllers: [LeadsClientsController],
  providers: [LeadCrmService],
  exports: [LeadCrmService],
})
export class LeadsClientsModule {}
