import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { Pool, PoolClient, PoolConfig, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(private readonly configService: ConfigService) {
    const databaseUrl = this.configService.get<string>('DATABASE_URL');
    const dbSslEnv = this.configService.get<string>('DB_SSL', '').toLowerCase();

    let poolConfig: PoolConfig;

    if (databaseUrl) {
      const isLocalUrl =
        databaseUrl.includes('localhost') ||
        databaseUrl.includes('127.0.0.1') ||
        databaseUrl.includes('@postgres:');
      const useSsl =
        dbSslEnv === 'true' ||
        (dbSslEnv !== 'false' && (!isLocalUrl || databaseUrl.includes('sslmode=require')));

      poolConfig = {
        connectionString: databaseUrl,
        ssl: useSsl ? { rejectUnauthorized: false } : undefined,
        max: 15,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
      };
    } else {
      poolConfig = {
        host: this.configService.get<string>('DB_HOST', 'localhost'),
        port: Number(this.configService.get<string>('DB_PORT', '5432')),
        database: this.configService.get<string>('DB_NAME', 'car_dealership_crm'),
        user: this.configService.get<string>('DB_USER', 'crm_user'),
        password: this.configService.get<string>('DB_PASSWORD', 'changeme_db_password'),
        ssl: dbSslEnv === 'true' ? { rejectUnauthorized: false } : undefined,
        max: 15,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
      };
    }

    this.pool = new Pool(poolConfig);

    this.pool.on('error', (err: Error) => {
      this.logger.error(`Unexpected PostgreSQL pool error: ${err.message}`);
    });
  }

  /**
   * Автоматическая инициализация пустой облачной БД (Neon / Render) при первом старте.
   * Выполняет schema.sql и seed.sql только если таблица users ещё не существует.
   */
  async onModuleInit(): Promise<void> {
    const autoInit = this.configService.get<string>(
      'AUTO_INIT_DB',
      this.configService.get<string>('DATABASE_URL') ? 'true' : 'false',
    );
    if (autoInit.toLowerCase() !== 'true') {
      return;
    }

    try {
      const check = await this.pool.query<{ tbl: string | null }>(
        "SELECT to_regclass('public.users') AS tbl",
      );
      const isInitialized = Boolean(check.rows[0]?.tbl);

      const sqlDirCandidates = [
        path.join(process.cwd(), 'sql'),
        path.join(process.cwd(), '..', 'sql'),
      ];
      const sqlDir = sqlDirCandidates.find((dir) => fs.existsSync(path.join(dir, 'schema.sql')));

      if (!isInitialized && sqlDir) {
        this.logger.log('База данных пустая — выполняем автоматическую инициализацию schema.sql и seed.sql...');
        const schemaSql = fs.readFileSync(path.join(sqlDir, 'schema.sql'), 'utf8');
        await this.pool.query(schemaSql);

        const seedPath = path.join(sqlDir, 'seed.sql');
        if (fs.existsSync(seedPath)) {
          const seedSql = fs.readFileSync(seedPath, 'utf8');
          await this.pool.query(seedSql);
        }
        this.logger.log('Схема и начальные данные успешно загружены в PostgreSQL.');
      }

      const migrationCandidates = [
        path.join(process.cwd(), 'migrations', '002_add_deleted_at_column.sql'),
        path.join(process.cwd(), 'server', 'migrations', '002_add_deleted_at_column.sql'),
      ];
      const migrationFile = migrationCandidates.find((file) => fs.existsSync(file));
      if (migrationFile) {
        const migrationSql = fs.readFileSync(migrationFile, 'utf8');
        await this.pool.query(migrationSql);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Ошибка автоинициализации БД: ${msg}`);
    }
  }

  /**
   * Выполняет параметризованный SQL-запрос (защита от SQL-инъекций).
   */
  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  /**
   * Выполняет набор операций внутри атомарной транзакции PostgreSQL.
   */
  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async checkConnection(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
