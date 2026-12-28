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
import { DealKanbanService } from './deal-kanban.service';
import { CreateDealDto, MoveDealStageDto } from './dto/deals.dto';

@ApiTags('Deals (Kanban)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('manager', 'rop')
@Controller('deals')
export class DealsController {
  constructor(private readonly dealKanbanService: DealKanbanService) {}

  @Get('kanban')
  @ApiOperation({ summary: 'Получить Канбан-доску сделок (6 этапов воронки)' })
  getKanban() {
    return this.dealKanbanService.getKanbanBoard();
  }

  @Post()
  @ApiOperation({ summary: 'Создать новую сделку в воронке' })
  createDeal(
    @Body() dto: CreateDealDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.dealKanbanService.createDeal(dto, user, req.ip);
  }

  @Patch(':id/stage')
  @ApiOperation({ summary: 'Переместить сделку на другой этап воронки (при delivered — расчёт VIP и гарантии)' })
  moveStage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveDealStageDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.dealKanbanService.moveDealStage(id, dto, user, req.ip);
  }
}
