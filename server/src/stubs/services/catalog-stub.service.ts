import { Injectable, Logger } from '@nestjs/common';
import {
  CatalogFilterDto,
  ICatalogGateway,
  VehicleStockStatus,
  VehicleStubDto,
} from '../interfaces/catalog-gateway.interface';

@Injectable()
export class CatalogStubService implements ICatalogGateway {
  private readonly logger = new Logger(CatalogStubService.name);

  /**
   * In-memory витрина автомобилей (заглушка внешнего складского сервиса).
   * Первые 3 VIN согласованы с демо-сделками из sql/seed.sql.
   */
  private readonly vehicles: VehicleStubDto[] = [
    {
      vin: 'XTA219010L0123456',
      brand: 'Lada',
      model: 'Vesta Sportline',
      year: 2025,
      trim: '1.6 MT Sportline',
      color: 'Чёрный обсидиан',
      engine: '1.6 л / 118 л.с.',
      transmission: '5-ст. МКПП',
      price: 1250000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'Z94K241BBNR098765',
      brand: 'Kia',
      model: 'K5',
      year: 2025,
      trim: 'GT Line 2.5 AT',
      color: 'Графитовый серый',
      engine: '2.5 л / 194 л.с.',
      transmission: '8-ст. АКПП',
      price: 2890000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'LVTDB21B3PD004321',
      brand: 'Chery',
      model: 'Tiggo 8 Pro Max',
      year: 2026,
      trim: 'Ultimate AWD',
      color: 'Тёмно-синий кобальт',
      engine: '2.0 Turbo / 197 л.с.',
      transmission: '7-ст. DCT',
      price: 3450000,
      stockStatus: 'reserved',
      imageUrl: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'LGWEF6A50RH112233',
      brand: 'Haval',
      model: 'Dargo X',
      year: 2025,
      trim: 'Premium 4WD',
      color: 'Антрацит',
      engine: '2.0 Turbo / 192 л.с.',
      transmission: '7-ст. РКПП',
      price: 3190000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'L6T7824S8ND223344',
      brand: 'Geely',
      model: 'Monjaro',
      year: 2026,
      trim: 'Flagship Exclusive',
      color: 'Изумрудный металлик',
      engine: '2.0 Turbo / 238 л.с.',
      transmission: '8-ст. АКПП',
      price: 4390000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'L6T7932Z1PD334455',
      brand: 'Geely',
      model: 'Coolray',
      year: 2025,
      trim: 'Flagship Sport',
      color: 'Красный кармин',
      engine: '1.5 Turbo / 147 л.с.',
      transmission: '7-ст. DCT',
      price: 2490000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1542362567-b07e54358753?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'XWEPH81ABM0445566',
      brand: 'Hyundai',
      model: 'Tucson',
      year: 2025,
      trim: 'Lifestyle 2.0 AWD',
      color: 'Серебристый титан',
      engine: '2.0 л / 150 л.с.',
      transmission: '6-ст. АКПП',
      price: 3120000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'LVSHCAMB7PE556677',
      brand: 'Exeed',
      model: 'TXL',
      year: 2026,
      trim: 'Flagship 2.0',
      color: 'Чёрный перламутр',
      engine: '2.0 Turbo / 197 л.с.',
      transmission: '8-ст. АКПП',
      price: 3890000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'LSJW74U91PZ667788',
      brand: 'Tank',
      model: '300',
      year: 2025,
      trim: 'City Premium 4WD',
      color: 'Матовый графит',
      engine: '2.0 Turbo / 220 л.с.',
      transmission: '8-ст. АКПП',
      price: 4450000,
      stockStatus: 'sold',
      imageUrl: 'https://images.unsplash.com/photo-1519245659620-e859806a8d3b?auto=format&fit=crop&w=900&q=80',
    },
    {
      vin: 'XTA219470R0778899',
      brand: 'Lada',
      model: 'Aura',
      year: 2026,
      trim: 'Status 1.8 CVT',
      color: 'Тёмный антрацит',
      engine: '1.8 л / 122 л.с.',
      transmission: 'Вариатор',
      price: 2650000,
      stockStatus: 'available',
      imageUrl: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=900&q=80',
    },
  ];

  listVehicles(filter: CatalogFilterDto = {}): VehicleStubDto[] {
    let result = [...this.vehicles];

    if (filter.search) {
      const q = filter.search.trim().toLowerCase();
      result = result.filter(
        (v) =>
          v.brand.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.vin.toLowerCase().includes(q) ||
          v.trim.toLowerCase().includes(q),
      );
    }

    if (filter.brand) {
      const b = filter.brand.trim().toLowerCase();
      result = result.filter((v) => v.brand.toLowerCase() === b);
    }

    if (filter.status) {
      result = result.filter((v) => v.stockStatus === filter.status);
    }

    if (typeof filter.minPrice === 'number' && !Number.isNaN(filter.minPrice)) {
      result = result.filter((v) => v.price >= filter.minPrice!);
    }

    if (typeof filter.maxPrice === 'number' && !Number.isNaN(filter.maxPrice)) {
      result = result.filter((v) => v.price <= filter.maxPrice!);
    }

    if (typeof filter.minYear === 'number' && !Number.isNaN(filter.minYear)) {
      result = result.filter((v) => v.year >= filter.minYear!);
    }

    if (filter.sortBy === 'price_asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (filter.sortBy === 'price_desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (filter.sortBy === 'year_desc') {
      result.sort((a, b) => b.year - a.year);
    }

    return result;
  }

  getByVin(vin: string): VehicleStubDto | null {
    const normalized = vin.trim().toUpperCase();
    return this.vehicles.find((v) => v.vin.toUpperCase() === normalized) ?? null;
  }

  setVinStatus(vin: string, status: VehicleStockStatus): boolean {
    const vehicle = this.getByVin(vin);
    if (!vehicle) {
      return false;
    }
    const prev = vehicle.stockStatus;
    vehicle.stockStatus = status;
    this.logger.log(`[CatalogStub] VIN ${vehicle.vin}: ${prev} -> ${status}`);
    return true;
  }
}
