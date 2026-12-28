import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CATALOG_GATEWAY,
  ICatalogGateway,
  VehicleStockStatus,
} from '../interfaces/catalog-gateway.interface';

@ApiTags('Catalog (Stub)')
@Controller('catalog')
export class CatalogController {
  constructor(
    @Inject(CATALOG_GATEWAY) private readonly catalogGateway: ICatalogGateway,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Получить витрину автомобилей из сервиса-заглушки склада' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'brand', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['available', 'reserved', 'sold'] })
  @ApiQuery({ name: 'minPrice', required: false, type: Number })
  @ApiQuery({ name: 'maxPrice', required: false, type: Number })
  @ApiQuery({ name: 'minYear', required: false, type: Number })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['price_asc', 'price_desc', 'year_desc'] })
  list(
    @Query('search') search?: string,
    @Query('brand') brand?: string,
    @Query('status') status?: VehicleStockStatus,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('minYear') minYear?: string,
    @Query('sortBy') sortBy?: 'price_asc' | 'price_desc' | 'year_desc',
  ) {
    return {
      source: 'CatalogStubService',
      items: this.catalogGateway.listVehicles({
        search,
        brand,
        status,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        minYear: minYear ? Number(minYear) : undefined,
        sortBy,
      }),
    };
  }

  @Get(':vin')
  @ApiOperation({ summary: 'Получить детальную карточку автомобиля по VIN' })
  getByVin(@Param('vin') vin: string) {
    const vehicle = this.catalogGateway.getByVin(vin);
    if (!vehicle) {
      throw new NotFoundException(`Автомобиль с VIN ${vin} не найден в каталоге`);
    }
    return vehicle;
  }
}
