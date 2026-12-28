export type VehicleStockStatus = 'available' | 'reserved' | 'sold';

export interface VehicleStubDto {
  vin: string;
  brand: string;
  model: string;
  year: number;
  trim: string;
  color: string;
  engine: string;
  transmission: string;
  price: number;
  stockStatus: VehicleStockStatus;
  imageUrl: string;
}

export interface CatalogFilterDto {
  search?: string;
  brand?: string;
  status?: VehicleStockStatus;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  sortBy?: 'price_asc' | 'price_desc' | 'year_desc';
}

export const CATALOG_GATEWAY = Symbol('CATALOG_GATEWAY');

export interface ICatalogGateway {
  listVehicles(filter?: CatalogFilterDto): VehicleStubDto[];
  getByVin(vin: string): VehicleStubDto | null;
  setVinStatus(vin: string, status: VehicleStockStatus): boolean;
}
