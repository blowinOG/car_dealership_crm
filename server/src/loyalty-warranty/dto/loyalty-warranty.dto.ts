import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateLoyaltyRulesDto {
  @ApiProperty({ example: 3000000 })
  @IsNumber()
  @Min(0)
  vipThreshold!: number;

  @ApiProperty({ example: 60 })
  @IsInt()
  @Min(1)
  @Max(120)
  vipWarrantyMonths!: number;

  @ApiProperty({ example: 36 })
  @IsInt()
  @Min(1)
  @Max(120)
  baseWarrantyMonths!: number;

  @ApiProperty({ example: 1.5 })
  @IsNumber()
  @Min(0)
  @Max(20)
  bonusRatePct!: number;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: ['client', 'manager', 'rop'] })
  @IsIn(['client', 'manager', 'rop'])
  role!: 'client' | 'manager' | 'rop';
}

export class CreateStaffUserDto {
  @ApiProperty({ example: 'manager3@dealership.local' })
  @IsString()
  @MinLength(3, { message: 'Логин должен содержать минимум 3 символа' })
  @MaxLength(100)
  login!: string;

  @ApiProperty({ example: 'DemoPass123!' })
  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать минимум 6 символов' })
  @MaxLength(100)
  password!: string;

  @ApiProperty({ enum: ['manager', 'rop'], required: false, default: 'manager' })
  @IsOptional()
  @IsIn(['manager', 'rop'])
  role?: 'manager' | 'rop';
}
