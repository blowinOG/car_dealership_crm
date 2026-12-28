import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AuditService } from '../src/audit/audit.service';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { DatabaseService } from '../src/database/database.service';
import { LeadsClientsController } from '../src/leads-clients/leads-clients.controller';
import { LeadCrmService } from '../src/leads-clients/lead-crm.service';
import { CatalogController } from '../src/stubs/controllers/catalog.controller';
import { CATALOG_GATEWAY } from '../src/stubs/interfaces/catalog-gateway.interface';
import { NOTIFICATION_GATEWAY } from '../src/stubs/interfaces/notification-gateway.interface';
import { VK_LEAD_GATEWAY } from '../src/stubs/interfaces/vk-lead-gateway.interface';
import { CatalogStubService } from '../src/stubs/services/catalog-stub.service';
import { NotificationStubService } from '../src/stubs/services/notification-stub.service';
import { VkApiStubService } from '../src/stubs/services/vk-api-stub.service';

describe('CRM REST API (Integration)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let mockDb: { query: jest.Mock; transaction: jest.Mock };

  const JWT_SECRET = 'test_secret_key_for_integration_suite';

  beforeAll(async () => {
    mockDb = {
      query: jest.fn().mockResolvedValue({ rows: [] }),
      transaction: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET })],
        }),
        PassportModule,
        JwtModule.register({
          secret: JWT_SECRET,
          signOptions: { expiresIn: '1h', algorithm: 'HS256' },
        }),
      ],
      controllers: [CatalogController, LeadsClientsController],
      providers: [
        JwtStrategy,
        LeadCrmService,
        { provide: DatabaseService, useValue: mockDb },
        { provide: AuditService, useValue: { log: jest.fn().mockResolvedValue(undefined) } },
        { provide: CATALOG_GATEWAY, useClass: CatalogStubService },
        { provide: VK_LEAD_GATEWAY, useClass: VkApiStubService },
        { provide: NOTIFICATION_GATEWAY, useClass: NotificationStubService },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/catalog returns 200 with vehicles from CatalogStubService', async () => {
    const res = await request(app.getHttpServer()).get('/api/catalog').expect(200);
    expect(res.body.source).toBe('CatalogStubService');
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBe(10);
  });

  it('POST /api/leads validates phone & pdConsent and returns unified error format', async () => {
    const badPhoneRes = await request(app.getHttpServer())
      .post('/api/leads')
      .send({ fullName: 'Тест', phone: 'invalid', pdConsent: true })
      .expect(400);
    expect(badPhoneRes.body.statusCode).toBe(400);
    expect(typeof badPhoneRes.body.error).toBe('string');

    const noConsentRes = await request(app.getHttpServer())
      .post('/api/leads')
      .send({ fullName: 'Тест', phone: '+79001234567', pdConsent: false })
      .expect(400);
    expect(noConsentRes.body.error).toContain('ФЗ-152');
  });

  it('GET /api/clients returns 401 without Bearer token', async () => {
    await request(app.getHttpServer()).get('/api/clients').expect(401);
  });

  it('GET /api/clients returns 403 for client role and 200 for manager role', async () => {
    const clientToken = jwtService.sign({
      sub: 'user-client-1',
      role: 'client',
      loginOrPhone: '+79001234567',
      clientId: '11111111-1111-4111-8111-111111111111',
    });

    await request(app.getHttpServer())
      .get('/api/clients')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    // IDOR: client tries to read another client's profile
    await request(app.getHttpServer())
      .get('/api/clients/22222222-2222-4222-8222-222222222222')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    const managerToken = jwtService.sign({
      sub: 'user-manager-1',
      role: 'manager',
      loginOrPhone: 'manager@dealership.local',
      clientId: null,
    });

    mockDb.query.mockResolvedValueOnce({
      rows: [{ client_id: '11111111-1111-4111-8111-111111111111', full_name: 'Иванов И.С.' }],
    });

    const okRes = await request(app.getHttpServer())
      .get('/api/clients')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(Array.isArray(okRes.body)).toBe(true);
    expect(okRes.body[0].full_name).toBe('Иванов И.С.');
  });
});
