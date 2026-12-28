import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CreateClientDto,
  CreateInteractionDto,
  CreateSiteLeadDto,
  UpdateClientDto,
  UpdateClientLoyaltyDto,
  VkWebhookStubDto,
} from './dto/leads-clients.dto';
import { LeadCrmService } from './lead-crm.service';

@ApiTags('Leads & Clients')
@Controller()
export class LeadsClientsController {
  constructor(private readonly leadCrmService: LeadCrmService) {}

  @Post('leads')
  @ApiOperation({ summary: 'Публичный захват лида с сайта (с проверкой согласия ПДн по ФЗ-152)' })
  captureSiteLead(@Body() dto: CreateSiteLeadDto, @Req() req: Request) {
    return this.leadCrmService.captureSiteLead(dto, req.ip);
  }

  @Post('webhooks/vk-stub')
  @ApiOperation({ summary: 'Эмуляция входящего webhook-лида из VK (VkApiStubService)' })
  handleVkWebhook(@Body() dto: VkWebhookStubDto, @Req() req: Request) {
    return this.leadCrmService.handleVkWebhook(dto, req.ip);
  }

  @Get('clients')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Список карточек клиентов и лидов (Менеджер / РОП)' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'source', required: false, enum: ['site', 'vk', 'call'] })
  @ApiQuery({ name: 'clientType', required: false, enum: ['lead', 'buyer'] })
  listClients(
    @Query('search') search?: string,
    @Query('source') source?: string,
    @Query('clientType') clientType?: string,
  ) {
    return this.leadCrmService.listClients(search, source, clientType);
  }

  @Post('clients')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Добавить нового клиента вживую (Менеджер / РОП)' })
  createClient(
    @Body() dto: CreateClientDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.leadCrmService.createClientByManager(dto, user, req.ip);
  }

  @Get('clients/:id/details')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Расширенная карточка клиента: сделки, брони, заметки и уведомления' })
  getClientDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.leadCrmService.getClientDetails(id);
  }

  @Patch('clients/:id/loyalty')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Управление VIP-статусом и бонусными рублями клиента' })
  updateClientLoyalty(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientLoyaltyDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.leadCrmService.updateClientLoyalty(id, dto, user, req.ip);
  }

  @Get('clients/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('client', 'manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Получить карточку клиента (защита от IDOR для роли client)' })
  getClient(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.leadCrmService.getClientById(id, user);
  }

  @Patch('clients/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Обновить карточку клиента / квалифицировать лида' })
  updateClient(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClientDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.leadCrmService.updateClient(id, dto, user, req.ip);
  }

  @Delete('clients/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Удалить карточку клиента (только РОП)' })
  deleteClient(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.leadCrmService.deleteClient(id, user, req.ip);
  }

  @Get('clients/:id/interactions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('client', 'manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'История взаимодействий и сообщений чата с клиентом' })
  getInteractions(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.leadCrmService.getInteractions(id, user);
  }

  @Post('clients/:id/interactions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('client', 'manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Отправить сообщение в чат / зафиксировать взаимодействие' })
  addInteraction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateInteractionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.leadCrmService.addInteraction(id, dto, user);
  }

  @Get('notifications/pushes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Получить внутренние PUSH-уведомления для менеджеров' })
  getPushes() {
    return this.leadCrmService.getManagerPushes();
  }

  @Patch('notifications/pushes/:id/read')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'rop')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Отметить PUSH-уведомление прочитанным' })
  markPushRead(@Param('id') id: string) {
    return this.leadCrmService.markPushRead(id);
  }
}
