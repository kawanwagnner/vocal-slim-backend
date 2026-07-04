import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, ScaleType, SessionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MusicService } from '../music/music.service';
import { MeasurementsService } from '../measurements/measurements.service';
import { SessionMetricsService } from '../measurements/session-metrics.service';
import { StartSessionDto } from './dto/start-session.dto';
import { CreateMeasurementsBatchDto } from '../measurements/dto/create-measurement.dto';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly music: MusicService,
    private readonly measurements: MeasurementsService,
    private readonly metrics: SessionMetricsService,
    private readonly config: ConfigService,
  ) {}

  private get defaultTolerance(): number {
    return this.config.get<number>('tuning.defaultToleranceCents') ?? 25;
  }

  private get defaultWarning(): number {
    return this.config.get<number>('tuning.defaultWarningCents') ?? 50;
  }

  /** Inicia uma sessao (anonima ou de usuario), a partir de exercicio ou ad-hoc. */
  async start(dto: StartSessionDto) {
    let scaleRoot: string | null = dto.scaleRoot
      ? this.music.normalizeNote(dto.scaleRoot)
      : null;
    let scaleType: ScaleType | null = dto.scaleType ?? null;
    let toleranceCents = dto.toleranceCents ?? this.defaultTolerance;
    let warningCents = dto.warningCents ?? this.defaultWarning;

    let targetNotesData: Prisma.TargetNoteCreateManySessionInput[] = [];

    if (dto.exerciseId) {
      const exercise = await this.prisma.exercise.findUnique({
        where: { id: dto.exerciseId },
        include: { steps: { orderBy: { order: 'asc' } } },
      });
      if (!exercise) {
        throw new NotFoundException(
          `Exercicio ${dto.exerciseId} nao encontrado.`,
        );
      }
      // Herda configuracao do exercicio quando o payload nao sobrescreve.
      scaleRoot = scaleRoot ?? exercise.scaleRoot;
      scaleType = scaleType ?? exercise.scaleType;
      toleranceCents = dto.toleranceCents ?? exercise.toleranceCents;
      warningCents = dto.warningCents ?? exercise.warningCents;

      targetNotesData = exercise.steps.map((step) => ({
        order: step.order,
        note: step.note,
        octave: step.octave,
        durationMs: step.durationMs,
      }));
    } else if (dto.targetNotes?.length) {
      targetNotesData = dto.targetNotes.map((tn, index) => ({
        order: tn.order ?? index,
        note: this.music.normalizeNote(tn.note),
        octave: tn.octave,
        durationMs: tn.durationMs ?? null,
      }));
    }

    if (warningCents < toleranceCents) {
      throw new BadRequestException(
        'warningCents deve ser maior ou igual a toleranceCents.',
      );
    }

    return this.prisma.vocalSession.create({
      data: {
        userId: dto.userId ?? null,
        exerciseId: dto.exerciseId ?? null,
        status: SessionStatus.ACTIVE,
        scaleRoot,
        scaleType,
        toleranceCents,
        warningCents,
        targetNotes: targetNotesData.length
          ? { createMany: { data: targetNotesData } }
          : undefined,
      },
      include: { targetNotes: { orderBy: { order: 'asc' } } },
    });
  }

  /** Adiciona um lote de medicoes a uma sessao ativa. */
  async addMeasurements(sessionId: string, dto: CreateMeasurementsBatchDto) {
    const session = await this.getActiveSession(sessionId);

    const data = this.measurements.normalizeBatch(
      session.id,
      dto.measurements,
      {
        toleranceCents: session.toleranceCents,
        warningCents: session.warningCents,
      },
    );

    const result = await this.prisma.vocalMeasurement.createMany({ data });

    return {
      sessionId: session.id,
      received: dto.measurements.length,
      stored: result.count,
    };
  }

  /** Finaliza a sessao: calcula e persiste o resultado consolidado. */
  async finish(sessionId: string) {
    const session = await this.getActiveSession(sessionId);

    const metrics = await this.computeMetrics(session.id, {
      scaleRoot: session.scaleRoot,
      scaleType: session.scaleType,
    });

    const [, result] = await this.prisma.$transaction([
      this.prisma.vocalSession.update({
        where: { id: session.id },
        data: { status: SessionStatus.FINISHED, finishedAt: new Date() },
      }),
      this.prisma.sessionResult.upsert({
        where: { sessionId: session.id },
        create: { sessionId: session.id, ...metrics },
        update: { ...metrics },
      }),
    ]);

    return result;
  }

  /** Retorna o resultado da sessao. Se ainda nao finalizada, calcula ao vivo. */
  async getResult(sessionId: string) {
    const session = await this.prisma.vocalSession.findUnique({
      where: { id: sessionId },
      include: { result: true },
    });
    if (!session) {
      throw new NotFoundException(`Sessao ${sessionId} nao encontrada.`);
    }

    if (session.result) {
      return { finished: true, ...session.result };
    }

    // Sessao ainda ativa: calcula previa sem persistir.
    const metrics = await this.computeMetrics(session.id, {
      scaleRoot: session.scaleRoot,
      scaleType: session.scaleType,
    });
    return { finished: false, sessionId: session.id, ...metrics };
  }

  // --------------------------- helpers ---------------------------

  private async computeMetrics(
    sessionId: string,
    scale: { scaleRoot: string | null; scaleType: ScaleType | null },
  ) {
    const measurements = await this.prisma.vocalMeasurement.findMany({
      where: { sessionId },
      orderBy: { timestampMs: 'asc' },
      select: {
        timestampMs: true,
        status: true,
        centsDeviation: true,
        detectedNote: true,
      },
    });

    return this.metrics.compute(measurements, {
      scaleRoot: scale.scaleRoot,
      scaleType: scale.scaleType,
    });
  }

  private async getActiveSession(sessionId: string) {
    const session = await this.prisma.vocalSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException(`Sessao ${sessionId} nao encontrada.`);
    }
    if (session.status !== SessionStatus.ACTIVE) {
      throw new ConflictException(
        `Sessao ${sessionId} nao esta ativa (status atual: ${session.status}).`,
      );
    }
    return session;
  }
}
