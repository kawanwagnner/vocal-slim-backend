import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { InMemoryPrisma } from './in-memory-prisma';

/**
 * Teste de integracao do fluxo de sessao:
 * start -> measurements -> finish -> result.
 * Usa PostgreSQL em memoria (fake) para nao depender de banco real.
 */
describe('Sessions flow (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(new InMemoryPrisma())
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health responde ok', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /music/notes retorna as 12 notas', async () => {
    const res = await request(app.getHttpServer())
      .get('/music/notes')
      .expect(200);
    expect(res.body.notes).toHaveLength(12);
    expect(res.body.notes).toContain('C');
  });

  it('executa o fluxo completo de uma sessao afinada em C major', async () => {
    // 1. start
    const start = await request(app.getHttpServer())
      .post('/sessions/start')
      .send({
        scaleRoot: 'C',
        scaleType: 'MAJOR',
        toleranceCents: 25,
        warningCents: 50,
        targetNotes: [
          { order: 0, note: 'C', octave: 4 },
          { order: 1, note: 'E', octave: 4 },
          { order: 2, note: 'G', octave: 4 },
        ],
      })
      .expect(201);

    const sessionId = start.body.id;
    expect(sessionId).toBeDefined();
    expect(start.body.status).toBe('ACTIVE');
    expect(start.body.targetNotes).toHaveLength(3);

    // 2. measurements - cantando afinado e dentro do tom
    const measurements = [
      { timestampMs: 0, frequencyHz: 261.63, detectedNote: 'C', detectedOctave: 4, centsDeviation: 2, status: 'IN_TUNE' },
      { timestampMs: 500, frequencyHz: 329.63, detectedNote: 'E', detectedOctave: 4, centsDeviation: -4, status: 'IN_TUNE' },
      { timestampMs: 1000, frequencyHz: 392.0, detectedNote: 'G', detectedOctave: 4, centsDeviation: 1, status: 'IN_TUNE' },
      { timestampMs: 1500, frequencyHz: 0, status: 'SILENCE' },
    ];

    const sent = await request(app.getHttpServer())
      .post(`/sessions/${sessionId}/measurements`)
      .send({ measurements })
      .expect(201);
    expect(sent.body.stored).toBe(4);

    // 3. finish
    const finished = await request(app.getHttpServer())
      .post(`/sessions/${sessionId}/finish`)
      .send()
      .expect(201);

    expect(finished.body.accuracyPercent).toBe(100);
    expect(finished.body.inKey).toBe(true);
    expect(finished.body.summary).toContain('afinado');

    // 4. result
    const result = await request(app.getHttpServer())
      .get(`/sessions/${sessionId}/result`)
      .expect(200);

    expect(result.body.finished).toBe(true);
    expect(result.body.accuracyPercent).toBe(100);
    expect(result.body.timeSilenceMs).toBeGreaterThan(0);
  });

  it('deriva status quando o front nao informa (canta abaixo do tom)', async () => {
    const start = await request(app.getHttpServer())
      .post('/sessions/start')
      .send({ targetNotes: [{ note: 'A', octave: 4 }] })
      .expect(201);
    const sessionId = start.body.id;

    // ~415 Hz = G#4, bem abaixo de A4 (440) -> TOO_LOW derivado
    await request(app.getHttpServer())
      .post(`/sessions/${sessionId}/measurements`)
      .send({
        measurements: [
          { timestampMs: 0, frequencyHz: 415, targetNote: 'A', targetOctave: 4 },
          { timestampMs: 500, frequencyHz: 415, targetNote: 'A', targetOctave: 4 },
        ],
      })
      .expect(201);

    const finished = await request(app.getHttpServer())
      .post(`/sessions/${sessionId}/finish`)
      .send()
      .expect(201);

    expect(finished.body.timeTooLowMs).toBeGreaterThan(0);
    expect(finished.body.accuracyPercent).toBe(0);
  });

  it('rejeita payload invalido (nota ausente) com 400', async () => {
    await request(app.getHttpServer())
      .post('/sessions/start')
      .send({ targetNotes: [{ octave: 4 }] })
      .expect(400);
  });

  it('retorna 404 ao finalizar sessao inexistente', async () => {
    await request(app.getHttpServer())
      .post('/sessions/00000000-0000-4000-8000-000000000000/finish')
      .send()
      .expect(404);
  });
});
