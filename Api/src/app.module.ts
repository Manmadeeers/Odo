import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule, type TypeOrmModuleOptions } from '@nestjs/typeorm';
import { createDatabaseOptions } from './database/database.config.js';
import { environmentSchema } from './config/environment.schema.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MailModule } from './modules/mail/mail.module.js';
import { MaintenanceModule } from './modules/maintenance/maintenance.module.js';
import { RoutingModule } from './modules/routing/routing.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { AdminUsersModule } from './modules/users/admin-users.module.js';
import { ActivitiesModule } from './modules/activities/activities.module.js';
import { TerritoriesModule } from './modules/territories/territories.module.js';
import { TeamsModule } from './modules/teams/teams.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: environmentSchema,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions => ({
        ...createDatabaseOptions(
          configService.getOrThrow<string>('DATABASE_URL'),
        ),
        autoLoadEntities: true,
        entities: [],
        migrations: [],
      }),
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    AuthModule,
    ActivitiesModule,
    TerritoriesModule,
    TeamsModule,
    AdminUsersModule,
    HealthModule,
    MailModule,
    MaintenanceModule,
    RoutingModule,
    UsersModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useClass: StandardSchemaValidationPipe,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
