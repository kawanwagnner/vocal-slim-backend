import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Usa o logger pino como logger oficial do Nest.
  app.useLogger(app.get(Logger));

  const port = Number(process.env.PORT ?? 3000);
  const apiPrefix = process.env.API_PREFIX ?? 'api';
  const corsOriginsRaw = process.env.CORS_ORIGINS;

  // Seguranca de headers.
  app.use(helmet());

  // CORS configuravel.
  const corsOrigins =
    !corsOriginsRaw || corsOriginsRaw.trim() === '' || corsOriginsRaw === '*'
      ? true
      : corsOriginsRaw.split(',').map((o) => o.trim());
  app.enableCors({ origin: corsOrigins, credentials: true });

  // Prefixo global das rotas.
  app.setGlobalPrefix(apiPrefix);

  // Validacao + sanitizacao global dos payloads.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // remove campos nao declarados nos DTOs
      forbidNonWhitelisted: true, // rejeita campos desconhecidos
      transform: true, // transforma payloads nas instancias dos DTOs
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // Tratamento global de erros.
  app.useGlobalFilters(new AllExceptionsFilter());

  // Swagger / OpenAPI.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Vocal Slim API')
    .setDescription(
      'API do MVP de treino vocal/afinacao: musica, exercicios, sessoes e resultados.',
    )
    .setVersion('0.1.0')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(`${apiPrefix}/docs`, app, document);

  await app.listen(port);
}

void bootstrap();
