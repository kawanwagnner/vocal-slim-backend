import { Injectable } from '@nestjs/common';
import { MeasurementStatus, ScaleType } from '@prisma/client';
import { MusicService } from '../music/music.service';

/** Subconjunto de campos de uma medicao usados no calculo de metricas. */
export interface MetricMeasurement {
  timestampMs: number;
  status: MeasurementStatus;
  centsDeviation: number | null;
  detectedNote: string | null;
}

export interface MetricsConfig {
  scaleRoot?: string | null;
  scaleType?: ScaleType | null;
  /**
   * Duracao assumida para a ultima medicao (e para preencher um unico ponto),
   * ja que nao ha "proxima" para medir o intervalo.
   */
  defaultFrameMs?: number;
  /**
   * Limite maximo de um intervalo entre medicoes. Gaps maiores (ex.: pausa
   * longa do app) sao limitados para nao inflar os tempos.
   */
  maxFrameMs?: number;
}

export interface SessionMetrics {
  totalMeasurements: number;
  timeInTuneMs: number;
  timeTooHighMs: number;
  timeTooLowMs: number;
  timeUnstableMs: number;
  timeSilenceMs: number;
  accuracyPercent: number;
  averageDeviationCents: number;
  maxDeviationCents: number;
  noteStability: number;
  inKey: boolean;
  inKeyPercent: number;
  summary: string;
}

const DEFAULT_FRAME_MS = 50;
const DEFAULT_MAX_FRAME_MS = 1000;
const IN_KEY_THRESHOLD = 80; // % minimo dentro da escala para considerar "no tom"

/**
 * Calcula as metricas consolidadas de uma sessao a partir das medicoes.
 * Logica pura (sem banco), facilmente testavel.
 */
@Injectable()
export class SessionMetricsService {
  constructor(private readonly music: MusicService) {}

  compute(
    measurements: MetricMeasurement[],
    config: MetricsConfig = {},
  ): SessionMetrics {
    const frame = config.defaultFrameMs ?? DEFAULT_FRAME_MS;
    const maxFrame = config.maxFrameMs ?? DEFAULT_MAX_FRAME_MS;

    const empty = this.emptyMetrics();
    if (measurements.length === 0) {
      return empty;
    }

    const ordered = [...measurements].sort(
      (a, b) => a.timestampMs - b.timestampMs,
    );

    const timeByStatus: Record<MeasurementStatus, number> = {
      IN_TUNE: 0,
      TOO_HIGH: 0,
      TOO_LOW: 0,
      UNSTABLE: 0,
      SILENCE: 0,
    };

    let inKeyMs = 0;
    let voicedMsForKey = 0;
    const voicedCents: number[] = [];
    let maxAbsCents = 0;

    const hasScale = Boolean(config.scaleRoot && config.scaleType);

    for (let i = 0; i < ordered.length; i++) {
      const current = ordered[i];
      const next = ordered[i + 1];
      const duration = next
        ? this.clamp(next.timestampMs - current.timestampMs, 0, maxFrame)
        : frame;

      timeByStatus[current.status] += duration;

      const isVoiced = current.status !== MeasurementStatus.SILENCE;
      if (isVoiced) {
        if (current.centsDeviation !== null) {
          const abs = Math.abs(current.centsDeviation);
          voicedCents.push(current.centsDeviation);
          maxAbsCents = Math.max(maxAbsCents, abs);
        }
        if (hasScale && current.detectedNote) {
          voicedMsForKey += duration;
          if (
            this.music.isNoteInScale(
              current.detectedNote,
              config.scaleRoot as string,
              config.scaleType as ScaleType,
            )
          ) {
            inKeyMs += duration;
          }
        }
      }
    }

    const totalVoicedMs =
      timeByStatus.IN_TUNE +
      timeByStatus.TOO_HIGH +
      timeByStatus.TOO_LOW +
      timeByStatus.UNSTABLE;

    const accuracyPercent =
      totalVoicedMs > 0
        ? this.round((timeByStatus.IN_TUNE / totalVoicedMs) * 100, 2)
        : 0;

    const averageDeviationCents =
      voicedCents.length > 0
        ? this.round(
            voicedCents.reduce((sum, c) => sum + Math.abs(c), 0) /
              voicedCents.length,
            2,
          )
        : 0;

    const noteStability = this.computeStability(voicedCents);

    const inKeyPercent = hasScale
      ? voicedMsForKey > 0
        ? this.round((inKeyMs / voicedMsForKey) * 100, 2)
        : 0
      : 100;
    const inKey = inKeyPercent >= IN_KEY_THRESHOLD;

    const metrics: SessionMetrics = {
      totalMeasurements: measurements.length,
      timeInTuneMs: timeByStatus.IN_TUNE,
      timeTooHighMs: timeByStatus.TOO_HIGH,
      timeTooLowMs: timeByStatus.TOO_LOW,
      timeUnstableMs: timeByStatus.UNSTABLE,
      timeSilenceMs: timeByStatus.SILENCE,
      accuracyPercent,
      averageDeviationCents,
      maxDeviationCents: this.round(maxAbsCents, 2),
      noteStability,
      inKey,
      inKeyPercent,
      summary: '',
    };

    metrics.summary = this.buildSummary(metrics, hasScale);
    return metrics;
  }

  // --------------------------- helpers ---------------------------

  /** Estabilidade 0-100 baseada no desvio-padrao do desvio em cents. */
  private computeStability(cents: number[]): number {
    if (cents.length < 2) {
      return cents.length === 1 ? 100 : 0;
    }
    const mean = cents.reduce((s, c) => s + c, 0) / cents.length;
    const variance =
      cents.reduce((s, c) => s + (c - mean) ** 2, 0) / cents.length;
    const stdDev = Math.sqrt(variance);
    // 1 semitom (100 cents) de desvio-padrao -> estabilidade 0.
    return this.round(this.clamp(100 - stdDev, 0, 100), 2);
  }

  private buildSummary(metrics: SessionMetrics, hasScale: boolean): string {
    if (metrics.totalMeasurements === 0) {
      return 'Nenhuma medicao recebida nesta sessao.';
    }

    const parts: string[] = [];
    parts.push(
      `Voce ficou afinado em ${metrics.accuracyPercent.toFixed(0)}% do tempo com voz.`,
    );

    if (metrics.accuracyPercent >= 80) {
      parts.push('Otima afinacao!');
    } else if (metrics.accuracyPercent >= 50) {
      parts.push('Afinacao razoavel, da pra melhorar.');
    } else {
      parts.push('Afinacao precisa de treino.');
    }

    if (metrics.timeTooHighMs > metrics.timeTooLowMs * 1.5) {
      parts.push('Voce tendeu a cantar acima do tom.');
    } else if (metrics.timeTooLowMs > metrics.timeTooHighMs * 1.5) {
      parts.push('Voce tendeu a cantar abaixo do tom.');
    }

    if (metrics.noteStability >= 80) {
      parts.push('Sua nota ficou bem estavel.');
    } else if (metrics.noteStability < 50) {
      parts.push('Sua nota oscilou bastante.');
    }

    if (hasScale) {
      parts.push(
        metrics.inKey
          ? `Voce permaneceu dentro da tonalidade (${metrics.inKeyPercent.toFixed(0)}%).`
          : `Voce saiu da tonalidade (apenas ${metrics.inKeyPercent.toFixed(0)}% dentro do tom).`,
      );
    }

    return parts.join(' ');
  }

  private emptyMetrics(): SessionMetrics {
    return {
      totalMeasurements: 0,
      timeInTuneMs: 0,
      timeTooHighMs: 0,
      timeTooLowMs: 0,
      timeUnstableMs: 0,
      timeSilenceMs: 0,
      accuracyPercent: 0,
      averageDeviationCents: 0,
      maxDeviationCents: 0,
      noteStability: 0,
      inKey: false,
      inKeyPercent: 0,
      summary: 'Nenhuma medicao recebida nesta sessao.',
    };
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }

  private round(value: number, decimals: number): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
  }
}
