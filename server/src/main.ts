import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import * as fs from 'fs';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const clientUrlEnv = configService.get<string>('CLIENT_URL', 'http://localhost:8080');
  const renderExternalUrl = configService.get<string>('RENDER_EXTERNAL_URL', '');
  const allowedOrigins = [
    ...clientUrlEnv.split(',').map((s) => s.trim()).filter(Boolean),
    ...(renderExternalUrl ? [renderExternalUrl.trim()] : []),
  ];

  app.enableCors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Car DealerShip CRM API')
    .setDescription('REST API клиентской CRM-системы автосалона (с заглушками склада, VK и уведомлений)')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Раздача собранного React SPA (используется при деплое единым контейнером на Render)
  const staticDir = configService.get<string>(
    'STATIC_DIR',
    path.join(process.cwd(), 'public'),
  );
  if (fs.existsSync(path.join(staticDir, 'index.html'))) {
    const expressApp = app.getHttpAdapter().getInstance() as express.Express;
    expressApp.use(express.static(staticDir));
    expressApp.get('*', (req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      return res.sendFile(path.join(staticDir, 'index.html'));
    });
    logger.log(`Serving React SPA static files from ${staticDir}`);
  }

  const port = Number(configService.get<string>('PORT', '3000'));
  await app.listen(port, '0.0.0.0');
  logger.log(`Car DealerShip CRM API started on http://0.0.0.0:${port}/api`);
  logger.log(`Swagger docs available at http://0.0.0.0:${port}/api/docs`);
}

bootstrap();
