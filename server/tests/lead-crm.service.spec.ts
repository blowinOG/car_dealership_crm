import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuthUser } from '../src/common/decorators/current-user.decorator';
import { LeadCrmService } from '../src/leads-clients/lead-crm.service';
import { CatalogStubService } from '../src/stubs/services/catalog-stub.service';
import { VkApiStubService } from '../src/stubs/services/vk-api-stub.service';

describe('LeadCrmService (Unit)', () => {
  let leadService: LeadCrmService;
  let mockDb: { query: jest.Mock; transaction: jest.Mock };
  let mockAudit: { log: jest.Mock };
  let mockNotify: { sendClientNotice: jest.Mock; sendManagerPush: jest.Mock };

  beforeEach(() => {
    mockDb = { query: jest.fn(), transaction: jest.fn() };
    mockAudit = { log: jest.fn().mockResolvedValue(undefined) };
    mockNotify = {
      sendClientNotice: jest.fn().mockResolvedValue(true),
      sendManagerPush: jest.fn().mockResolvedValue(undefined),
    };

    leadService = new LeadCrmService(
      mockDb as never,
      mockAudit as never,
      new CatalogStubService(),
      new VkApiStubService(),
      mockNotify as never,
    );
  });

  it('rejects lead submission without FZ-152 personal data consent', async () => {
    await expect(
      leadService.captureSiteLead({
        fullName: 'Тестов Тест',
        phone: '+79001112233',
        pdConsent: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('captures site lead, creates deal & notifies manager when pdConsent is true', async () => {
    mockDb.transaction.mockImplementation(async (cb: (tx: { query: jest.Mock }) => Promise<unknown>) => {
      const tx = {
        query: jest
          .fn()
          .mockResolvedValueOnce({ rows: [] }) // no existing client
          .mockResolvedValueOnce({ rows: [{ client_id: 'client-new' }] }) // insert client
          .mockResolvedValueOnce({ rows: [] }) // insert loyalty
          .mockResolvedValueOnce({ rows: [{ deal_id: 'deal-new' }] }) // insert deal
          .mockResolvedValueOnce({ rows: [] }), // insert interaction
      };
      return cb(tx);
    });

    const res = await leadService.captureSiteLead({
      fullName: 'Смирнов Алексей',
      phone: '+79001112233',
      vehicleVin: 'XTA219010L0123456',
      priceDropSubscribe: true,
      pdConsent: true,
    });

    expect(res.clientId).toBe('client-new');
    expect(res.dealId).toBe('deal-new');
    expect(res.isNew).toBe(true);
    expect(mockNotify.sendManagerPush).toHaveBeenCalledWith(
      'Новый лид с сайта',
      expect.stringContaining('Смирнов Алексей'),
      'client-new',
    );
  });

  it('simulates VK webhook lead and pushes alert to manager', async () => {
    mockDb.transaction.mockImplementation(async (cb: (tx: { query: jest.Mock }) => Promise<unknown>) => {
      const tx = {
        query: jest
          .fn()
          .mockResolvedValueOnce({ rows: [] })
          .mockResolvedValueOnce({ rows: [{ client_id: 'vk-client-1' }] })
          .mockResolvedValueOnce({ rows: [] })
          .mockResolvedValueOnce({ rows: [{ deal_id: 'vk-deal-1' }] })
          .mockResolvedValueOnce({ rows: [] }),
      };
      return cb(tx);
    });

    const res = await leadService.handleVkWebhook({});
    expect(res.clientId).toBe('vk-client-1');
    expect(res.dealId).toBe('vk-deal-1');
    expect(mockNotify.sendManagerPush).toHaveBeenCalledWith(
      'Новый лид из VK',
      expect.any(String),
      'vk-client-1',
    );
  });

  it('prevents client role from accessing another client profile (IDOR)', async () => {
    const clientUser: AuthUser = {
      userId: 'u-1',
      role: 'client',
      loginOrPhone: '+79001234567',
      clientId: 'client-own',
    };

    await expect(
      leadService.getClientById('client-foreign', clientUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects lead submission for reserved or sold vehicles', async () => {
    await expect(
      leadService.captureSiteLead({
        fullName: 'Тестов Тест',
        phone: '+79001112233',
        vehicleVin: 'LVTDB21B3PD004321',
        pdConsent: true,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
