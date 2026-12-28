import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateSiteLeadDto {
  @ApiProperty({ example: 'Иванов Пётр Сергеевич' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите ФИО' })
  fullName!: string;

  @ApiProperty({ example: '+79001112233' })
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат номера телефона' })
  phone!: string;

  @ApiProperty({ example: 'client@example.com', required: false })
  @IsOptional()
  @IsEmail({}, { message: 'Некорректный формат email' })
  email?: string;

  @ApiProperty({ example: 'Z94K241BBNR098765', required: false })
  @IsOptional()
  @IsString()
  @Length(17, 17, { message: 'VIN должен содержать ровно 17 символов' })
  vehicleVin?: string;

  @ApiProperty({ example: 'Хочу записаться на тест-драйв', required: false })
  @IsOptional()
  @IsString()
  comment?: string;

  @ApiProperty({ example: false, required: false })
  @IsOptional()
  @IsBoolean()
  priceDropSubscribe?: boolean;

  @ApiProperty({ example: true, description: 'Обязательное согласие на обработку ПДн (ФЗ-152)' })
  @IsBoolean({ message: 'Согласие на обработку ПДн обязательно' })
  pdConsent!: boolean;
}

export class VkWebhookStubDto {
  @ApiProperty({ required: false, example: 'Соколова Анна' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiProperty({ required: false, example: '+79125550011' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ required: false, example: 'vk_100500' })
  @IsOptional()
  @IsString()
  vkId?: string;

  @ApiProperty({ required: false, example: 'Интересует Chery Tiggo 8 Pro Max' })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiProperty({ required: false, example: 'Z94K241BBNR098765' })
  @IsOptional()
  @IsString()
  vehicleVin?: string;
}

export class UpdateClientDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат телефона' })
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v !== null && v !== undefined)
  @IsEmail({}, { message: 'Некорректный email' })
  email?: string;

  @ApiProperty({ required: false, enum: ['lead', 'buyer'] })
  @IsOptional()
  @IsIn(['lead', 'buyer'])
  clientType?: 'lead' | 'buyer';
}

export class CreateClientDto {
  @ApiProperty({ example: 'Кузнецов Алексей Викторович' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите ФИО клиента' })
  fullName!: string;

  @ApiProperty({ example: '+79001112233' })
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат номера телефона' })
  phone!: string;

  @ApiProperty({ required: false, example: 'client@example.com' })
  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v !== null && v !== undefined)
  @IsEmail({}, { message: 'Некорректный формат email' })
  email?: string;

  @ApiProperty({ required: false, enum: ['lead', 'buyer'], default: 'lead' })
  @IsOptional()
  @IsIn(['lead', 'buyer'])
  clientType?: 'lead' | 'buyer';

  @ApiProperty({ required: false, enum: ['site', 'vk', 'call'], default: 'call' })
  @IsOptional()
  @IsIn(['site', 'vk', 'call'])
  leadSource?: 'site' | 'vk' | 'call';

  @ApiProperty({ required: false, example: 'Пришёл в салон, интересуется кроссоверами' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateClientLoyaltyDto {
  @ApiProperty({ required: false, enum: ['Standard', 'VIP'] })
  @IsOptional()
  @IsIn(['Standard', 'VIP'])
  tier?: 'Standard' | 'VIP';

  @ApiProperty({ required: false, example: 25000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  bonusPoints?: number;

  @ApiProperty({ required: false, example: 7 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  discountPct?: number;
}

export class CreateInteractionDto {
  @ApiProperty({ enum: ['chat', 'vk', 'sms', 'email', 'call', 'note'], default: 'chat' })
  @IsIn(['chat', 'vk', 'sms', 'email', 'call', 'note'])
  channel!: 'chat' | 'vk' | 'sms' | 'email' | 'call' | 'note';

  @ApiProperty({ example: 'Добрый день! Подскажите, когда удобно приехать на тест-драйв?' })
  @IsString()
  @IsNotEmpty({ message: 'Текст сообщения не может быть пустым' })
  content!: string;
}
