export type UserRole = 'client' | 'manager' | 'rop';

export interface AuthUser {
  userId: string;
  role: UserRole;
  loginOrPhone: string;
  clientId?: string | null;
}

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

export interface CatalogFilter {
  search?: string;
  brand?: string;
  status?: VehicleStockStatus | '';
  minPrice?: string;
  maxPrice?: string;
  sortBy?: 'price_asc' | 'price_desc' | 'year_desc' | '';
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  text: string;
}
