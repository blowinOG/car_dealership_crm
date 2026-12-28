import { Body, Controller, Delete, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import {
  ClientLoginDto,
  RefreshTokenDto,
  RegisterClientDto,
  RequestOtpDto,
  StaffLoginDto,
  VerifyOtpDto,
  VkLoginDto,
} from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Регистрация обычного пользователя (клиента) по телефону и паролю' })
  registerClient(@Body() dto: RegisterClientDto, @Req() req: Request) {
    return this.authService.registerClient(dto, req.ip);
  }

  @Post('login')
  @ApiOperation({ summary: 'Вход обычного пользователя (клиента) по телефону/email и паролю' })
  clientLogin(@Body() dto: ClientLoginDto, @Req() req: Request) {
    return this.authService.clientLogin(dto, req.ip);
  }

  @Post('staff/login')
  @ApiOperation({ summary: 'Вход сотрудника (менеджер / РОП) по логину и паролю' })
  staffLogin(@Body() dto: StaffLoginDto, @Req() req: Request) {
    return this.authService.staffLogin(dto, req.ip);
  }

  @Post('otp/request')
  @ApiOperation({ summary: 'Запрос OTP-кода для входа клиента по номеру телефона' })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Post('otp/verify')
  @ApiOperation({ summary: 'Подтверждение OTP-кода и выдача JWT-токенов клиенту' })
  verifyOtp(@Body() dto: VerifyOtpDto, @Req() req: Request) {
    return this.authService.verifyOtp(dto, req.ip);
  }

  @Post('vk')
  @ApiOperation({ summary: 'Вход клиента через VK ID (сервис-заглушка VkApiStubService)' })
  vkLogin(@Body() dto: VkLoginDto, @Req() req: Request) {
    return this.authService.vkLogin(dto, req.ip);
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Обновление пары access/refresh JWT-токенов' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Получить профиль текущего авторизованного пользователя' })
  getProfile(@CurrentUser() user: AuthUser) {
    return this.authService.getProfile(user);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить учётную запись и персональные данные (ФСТЭК / ФЗ-152)' })
  deleteMe(@CurrentUser() user: AuthUser, @Req() req: Request) {
    return this.authService.deleteMe(user, req.ip);
  }
}
