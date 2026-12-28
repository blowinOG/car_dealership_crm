import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNumber, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';

export const DEAL_STAGES = [
  'new_lead',
  'qualified',
  'test_drive',
  'booking_payment',
  'preparation',
  'delivered',
] as const;

export type DealStage = (typeof DEAL_STAGES)[number];

export class CreateDealDto {
  @ApiProperty()
  @IsUUID()
  clientId!: string;

  @ApiProperty({ example: 'Z94K241BBNR098765' })
  @IsString()
  @Length(17, 17, { message: 'VIN должен содержать 17 символов' })
  vehicleVin!: string;

  @ApiProperty({ required: false, example: 2890000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;
}

export class MoveDealStageDto {
  @ApiProperty({ enum: DEAL_STAGES })
  @IsIn(DEAL_STAGES, { message: 'Некорректный этап воронки продаж' })
  stage!: DealStage;
}
