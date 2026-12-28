import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({ example: 'Z94K241BBNR098765' })
  @IsString()
  @Length(17, 17, { message: 'VIN должен содержать ровно 17 символов' })
  vehicleVin!: string;
}

export class ExpireCheckDto {
  @ApiProperty({ required: false, description: 'Опционально: принудительно истечь указанную бронь (для демо)' })
  @IsOptional()
  @IsUUID()
  forceBookingId?: string;
}
