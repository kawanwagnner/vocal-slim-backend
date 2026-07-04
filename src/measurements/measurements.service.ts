import { Injectable } from '@nestjs/common';
import { MeasurementStatus, Prisma } from '@prisma/client';
import { MusicService } from '../music/music.service';
import { CreateMeasurementDto } from './dto/create-measurement.dto';

const SILENCE_FREQUENCY_THRESHOLD = 1; // Hz; abaixo disso consideramos silencio

export interface NormalizationContext {
  toleranceCents: number;
  warningCents: number;
}

/**
 * Responsavel por normalizar e preparar medicoes para persistencia.
 * Quando o front nao informa cents ou status, o back os deriva a partir
 * da frequencia e da nota alvo, garantindo dados consistentes.
 */
@Injectable()
export class MeasurementsService {
  constructor(private readonly music: MusicService) {}

  /**
   * Normaliza um lote de medicoes para o formato do banco (Prisma createMany),
   * derivando cents e status quando ausentes.
   */
  normalizeBatch(
    sessionId: string,
    dtos: CreateMeasurementDto[],
    ctx: NormalizationContext,
  ): Prisma.VocalMeasurementCreateManyInput[] {
    return dtos.map((dto) => this.normalize(sessionId, dto, ctx));
  }

  private normalize(
    sessionId: string,
    dto: CreateMeasurementDto,
    ctx: NormalizationContext,
  ): Prisma.VocalMeasurementCreateManyInput {
    const detectedNote = dto.detectedNote
      ? this.music.normalizeNote(dto.detectedNote)
      : null;
    const targetNote = dto.targetNote
      ? this.music.normalizeNote(dto.targetNote)
      : null;

    const isSilence = dto.frequencyHz < SILENCE_FREQUENCY_THRESHOLD;

    // Deriva o desvio em cents se nao informado e houver nota alvo.
    let centsDeviation = dto.centsDeviation ?? null;
    if (
      centsDeviation === null &&
      !isSilence &&
      targetNote &&
      dto.targetOctave !== undefined &&
      dto.targetOctave !== null
    ) {
      centsDeviation = this.music.centsFromNote(
        dto.frequencyHz,
        targetNote,
        dto.targetOctave,
      );
    }

    const status = dto.status ?? this.deriveStatus(centsDeviation, isSilence, ctx);

    return {
      sessionId,
      timestampMs: dto.timestampMs,
      frequencyHz: dto.frequencyHz,
      detectedNote,
      detectedOctave: dto.detectedOctave ?? null,
      centsDeviation,
      targetNote,
      targetOctave: dto.targetOctave ?? null,
      status,
    };
  }

  /**
   * Deriva o status a partir do desvio em cents.
   * Sem desvio disponivel (e com voz) -> UNSTABLE (nao da pra avaliar afinacao).
   */
  private deriveStatus(
    centsDeviation: number | null,
    isSilence: boolean,
    ctx: NormalizationContext,
  ): MeasurementStatus {
    if (isSilence) return MeasurementStatus.SILENCE;
    if (centsDeviation === null) return MeasurementStatus.UNSTABLE;

    const abs = Math.abs(centsDeviation);
    if (abs <= ctx.toleranceCents) return MeasurementStatus.IN_TUNE;
    if (abs > ctx.warningCents) {
      return centsDeviation > 0
        ? MeasurementStatus.TOO_HIGH
        : MeasurementStatus.TOO_LOW;
    }
    // Zona de atencao (entre tolerance e warning): ainda marcamos a direcao.
    return centsDeviation > 0
      ? MeasurementStatus.TOO_HIGH
      : MeasurementStatus.TOO_LOW;
  }
}
