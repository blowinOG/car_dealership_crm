import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { DatabaseModule } from './database/database.module';
import { DealsModule } from './deals/deals.module';
import { HealthController } from './health.controller';
import { LeadsClientsModule } from './leads-clients/leads-clients.module';
import { LoyaltyWarrantyModule } from './loyalty-warranty/loyalty-warranty.module';
import { StubsModule } from './stubs/stubs.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../.env', '.env'],
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    AuditModule,
    StubsModule,
    AuthModule,
    LeadsClientsModule,
    BookingsModule,
    LoyaltyWarrantyModule,
    DealsModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
