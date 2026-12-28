import { CatalogStubService } from '../src/stubs/services/catalog-stub.service';

describe('CatalogStubService (Unit)', () => {
  let catalog: CatalogStubService;

  beforeEach(() => {
    catalog = new CatalogStubService();
  });

  it('returns initial list of 10 vehicles with 17-char VINs', () => {
    const items = catalog.listVehicles();
    expect(items.length).toBe(10);
    for (const item of items) {
      expect(item.vin).toHaveLength(17);
    }
  });

  it('filters vehicles by brand and price range and sorts ascending', () => {
    const items = catalog.listVehicles({
      brand: 'Geely',
      minPrice: 2000000,
      maxPrice: 4500000,
      sortBy: 'price_asc',
    });
    expect(items.length).toBe(2);
    expect(items[0].price).toBeLessThanOrEqual(items[1].price);
    expect(items.every((v) => v.brand === 'Geely')).toBe(true);
  });

  it('updates VIN status case-insensitively and returns false for unknown VIN', () => {
    const updated = catalog.setVinStatus('xta219010l0123456', 'reserved');
    expect(updated).toBe(true);
    expect(catalog.getByVin('XTA219010L0123456')?.stockStatus).toBe('reserved');

    const missing = catalog.setVinStatus('UNKNOWN0000000000', 'sold');
    expect(missing).toBe(false);
  });
});
