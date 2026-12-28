import { ConflictException, ForbiddenException } from '@nestjs/common';
import { BookingService } from '../src/bookings/booking.service';
import { AuthUser } from '../src/common/decorators/current-user.decorator';
import { CatalogStubService } from '../src/stubs/services/catalog-stub.service';

describe('BookingService (Unit)', () => {
  let bookingService: BookingService;
  let catalogStub: CatalogStubService;
  let mockDb: { query: jest.Mock; transaction: jest.Mock };
  let mockAudit: { log: jest.Mock };
  let mockNotify: { sendClientNotice: jest.Mock; sendManagerPush: jest.Mock };

  const clientUser: AuthUser = {
    userId: 'user-1',
    role: 'client',
    loginOrPhone: '+79001234567',
    clientId: 'client-1',
  };

  beforeEach(() => {
    catalogStub = new CatalogStubService();
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
    mockNotify = {
      sendClientNotice: jest.fn().mockResolvedValue(true),
      sendManagerPush: jest.fn().mockResolvedValue(undefined),
    };
    mockDb = {
      query: jest.fn(),
      transaction: jest.fn(),
    };

    bookingService = new BookingService(
      mockDb as never,
      mockAudit as never,
      catalogStub,
      mockNotify as never,
    );
  });

  it('creates 24h booking and switches VIN status to reserved in CatalogStubService', async () => {
    mockDb.transaction.mockImplementation(async (cb: (tx: { query: jest.Mock }) => Promise<unknown>) => {
      const tx = {
        query: jest
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // no active booking
          .mockResolvedValueOnce({
            rows: [
              {
                booking_id: 'booking-1',
                client_id: 'client-1',
                vehicle_vin: 'XTA219010L0123456',
                expires_at: new Date(Date.now() + 86400000).toISOString(),
                status: 'active',
              },
            ],
          })
          .mockResolvedValueOnce({ rows: [] }) // no existing deal
          .mockResolvedValueOnce({ rows: [] }), // insert deal
      };
      return cb(tx);
    });

    const created = await bookingService.createBooking(
      { vehicleVin: 'XTA219010L0123456' },
      clientUser,
      '127.0.0.1',
    );

    expect(created.status).toBe('active');
    expect(catalogStub.getByVin('XTA219010L0123456')?.stockStatus).toBe('reserved');
    expect(mockNotify.sendClientNotice).toHaveBeenCalledTimes(1);
    expect(mockNotify.sendManagerPush).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when booking an already reserved or sold vehicle', async () => {
    await expect(
      bookingService.createBooking({ vehicleVin: 'LVTDB21B3PD004321' }, clientUser),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks cancelling another client booking (IDOR protection)', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          booking_id: 'booking-other',
          client_id: 'another-client-id',
          vehicle_vin: 'XTA219010L0123456',
          status: 'active',
        },
      ],
    });

    await expect(
      bookingService.cancelBooking('booking-other', clientUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('expires overdue bookings and returns VIN back to available', async () => {
    catalogStub.setVinStatus('Z94K241BBNR098765', 'reserved');
    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          booking_id: 'booking-exp-1',
          client_id: 'client-1',
          vehicle_vin: 'Z94K241BBNR098765',
          status: 'expired',
        },
      ],
    });

    const result = await bookingService.cancelExpiredBookings();

    expect(result.expiredCount).toBe(1);
    expect(result.vins).toEqual(['Z94K241BBNR098765']);
    expect(catalogStub.getByVin('Z94K241BBNR098765')?.stockStatus).toBe('available');
    expect(mockNotify.sendClientNotice).toHaveBeenCalled();
    expect(mockNotify.sendManagerPush).toHaveBeenCalled();
  });
});
