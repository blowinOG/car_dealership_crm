import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateStaffUserDto, UpdateLoyaltyRulesDto, UpdateUserRoleDto } from './dto/loyalty-warranty.dto';
import { LoyaltyWarrantyService } from './loyalty-warranty.service';

@ApiTags('Loyalty, Warranty & Cabinet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class LoyaltyWarrantyController {
  constructor(private readonly loyaltyService: LoyaltyWarrantyService) {}

  @Get('cabinet/overview')
  @Roles('client')
  @ApiOperation({ summary: 'Обзор личного кабинета клиента (профиль, брони, сделки, гарантия, бонусы)' })
  getCabinetOverview(@CurrentUser() user: AuthUser) {
    return this.loyaltyService.getCabinetOverview(user);
  }

  @Get('loyalty/rules')
  @Roles('manager', 'rop')
  @ApiOperation({ summary: 'Получить текущие правила программы лояльности и гарантий' })
  getRules() {
    return this.loyaltyService.getRules();
  }

  @Patch('loyalty/rules')
  @Roles('rop')
  @ApiOperation({ summary: 'Обновить правила программы лояльности (только РОП)' })
  updateRules(
    @Body() dto: UpdateLoyaltyRulesDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.loyaltyService.updateRules(dto, user, req.ip);
  }

  @Get('users')
  @Roles('rop')
  @ApiOperation({ summary: 'Список пользователей и ролей (только РОП)' })
  listUsers() {
    return this.loyaltyService.listUsersWithRoles();
  }

  @Post('users')
  @Roles('rop')
  @ApiOperation({ summary: 'Добавить нового менеджера или сотрудника (только РОП)' })
  createStaffUser(
    @Body() dto: CreateStaffUserDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.loyaltyService.createStaffUser(dto, user, req.ip);
  }

  @Patch('users/:id/role')
  @Roles('rop')
  @ApiOperation({ summary: 'Изменить роль пользователя (только РОП)' })
  updateUserRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.loyaltyService.updateUserRole(id, dto, user, req.ip);
  }
}
