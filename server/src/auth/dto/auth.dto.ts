import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class RegisterClientDto {
  @ApiProperty({ example: 'Смирнов Алексей Игоревич' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите ФИО' })
  @MaxLength(150)
  fullName!: string;

  @ApiProperty({ example: '+79009876543' })
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат номера телефона' })
  phone!: string;

  @ApiProperty({ example: 'client@example.com', required: false })
  @IsOptional()
  @ValidateIf((_, v) => v !== '' && v !== null && v !== undefined)
  @IsEmail({}, { message: 'Некорректный формат email' })
  email?: string;

  @ApiProperty({ example: 'MySecret123' })
  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать минимум 6 символов' })
  @MaxLength(100)
  password!: string;

  @ApiProperty({ example: true })
  @IsBoolean({ message: 'Необходимо согласие на обработку персональных данных' })
  pdConsent!: boolean;
}

export class ClientLoginDto {
  @ApiProperty({ example: '+79009876543' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите телефон или email' })
  loginOrPhone!: string;

  @ApiProperty({ example: 'MySecret123' })
  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать минимум 6 символов' })
  password!: string;
}

export class StaffLoginDto {
  @ApiProperty({ example: 'manager@dealership.local' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите логин сотрудника' })
  login!: string;

  @ApiProperty({ example: 'DemoPass123!' })
  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать минимум 6 символов' })
  password!: string;
}

export class RequestOtpDto {
  @ApiProperty({ example: '+79001234567' })
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат номера телефона' })
  phone!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '+79001234567' })
  @IsString()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Некорректный формат номера телефона' })
  phone!: string;

  @ApiProperty({ example: '123456', description: 'Для демо-проверки принимается код 123456 или сгенерированный код' })
  @IsString()
  @Length(4, 8, { message: 'OTP-код должен содержать от 4 до 8 символов' })
  code!: string;

  @ApiProperty({ example: 'Иванов Иван Сергеевич', required: false })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  pdConsent?: boolean;
}

export class VkLoginDto {
  @ApiProperty({ example: 'demo_vk_code' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите код авторизации VK ID' })
  code!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Refresh-токен обязателен' })
  refreshToken!: string;
}
