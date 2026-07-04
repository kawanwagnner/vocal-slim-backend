import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { MusicModule } from './music/music.module';
import { ExercisesModule } from './exercises/exercises.module';
import { MeasurementsModule } from './measurements/measurements.module';
import { SessionsModule } from './sessions/sessions.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      cache: true,
    }),

    // Logs estruturados (pino). Em dev usa pino-pretty para leitura humana.
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('logLevel') ?? 'info',
          transport:
            config.get<string>('nodeEnv') === 'production'
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: { singleLine: true, translateTime: 'SYS:standard' },
                },
          // Evita logar dados sensiveis em headers.
          redact: ['req.headers.authorization', 'req.headers.cookie'],
        },
      }),
    }),

    // Rate limit basico por IP.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>('rateLimit.ttlMs') ?? 60000,
          limit: config.get<number>('rateLimit.limit') ?? 120,
        },
      ],
    }),

    PrismaModule,
    HealthModule,
    MusicModule,
    ExercisesModule,
    MeasurementsModule,
    SessionsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
