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
import { BookingService } from './booking.service';
import { CreateBookingDto, ExpireCheckDto } from './dto/bookings.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingService: BookingService) {}

  @Post()
  @Roles('client')
  @ApiOperation({ summary: 'Забронировать автомобиль по VIN на 24 часа (Клиент)' })
  createBooking(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingService.createBooking(dto, user, req.ip);
  }

  @Get()
  @Roles('client', 'manager', 'rop')
  @ApiOperation({ summary: 'Список броней (клиент видит только свои, менеджер/РОП — все)' })
  listBookings(@CurrentUser() user: AuthUser) {
    return this.bookingService.listBookings(user);
  }

  @Patch(':id/cancel')
  @Roles('client', 'manager', 'rop')
  @ApiOperation({ summary: 'Отменить активную бронь' })
  cancelBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
  ) {
    return this.bookingService.cancelBooking(id, user, req.ip);
  }

  @Post('expire-check')
  @Roles('manager', 'rop')
  @ApiOperation({ summary: 'Запустить проверку истекших 24ч броней (или принудительно для демо)' })
  expireCheck(@Body() dto: ExpireCheckDto) {
    return this.bookingService.cancelExpiredBookings(dto.forceBookingId);
  }
}
