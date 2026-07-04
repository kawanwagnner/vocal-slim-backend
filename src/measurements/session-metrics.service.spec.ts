import { MeasurementStatus } from '@prisma/client';
import { MusicService } from '../music/music.service';
import {
  MetricMeasurement,
  SessionMetricsService,
} from './session-metrics.service';

function m(
  timestampMs: number,
  status: MeasurementStatus,
  centsDeviation: number | null = 0,
  detectedNote: string | null = null,
): MetricMeasurement {
  return { timestampMs, status, centsDeviation, detectedNote };
}

describe('SessionMetricsService', () => {
  let service: SessionMetricsService;

  beforeEach(() => {
    service = new SessionMetricsService(new MusicService());
  });

  it('retorna metricas vazias sem medicoes', () => {
    const result = service.compute([]);
    expect(result.totalMeasurements).toBe(0);
    expect(result.accuracyPercent).toBe(0);
    expect(result.summary).toContain('Nenhuma medicao');
  });

  it('calcula 100% de acerto quando tudo esta afinado', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 5),
      m(100, MeasurementStatus.IN_TUNE, -3),
      m(200, MeasurementStatus.IN_TUNE, 2),
    ];
    const result = service.compute(measurements, { maxFrameMs: 1000 });
    expect(result.accuracyPercent).toBe(100);
    expect(result.timeInTuneMs).toBeGreaterThan(0);
    expect(result.timeTooHighMs).toBe(0);
  });

  it('acumula tempo por status usando os intervalos entre medicoes', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 5), // dura 100ms
      m(100, MeasurementStatus.TOO_HIGH, 60), // dura 100ms
      m(200, MeasurementStatus.IN_TUNE, 0), // dura frame default
    ];
    const result = service.compute(measurements, { defaultFrameMs: 50 });
    expect(result.timeInTuneMs).toBe(150); // 100 + 50 (ultima)
    expect(result.timeTooHighMs).toBe(100);
  });

  it('exclui silencio do tempo com voz no calculo de acerto', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 0), // 100ms voz afinada
      m(100, MeasurementStatus.SILENCE, null), // 100ms silencio
      m(200, MeasurementStatus.IN_TUNE, 0), // frame final
    ];
    const result = service.compute(measurements, { defaultFrameMs: 50 });
    expect(result.timeSilenceMs).toBe(100);
    // tempo com voz = 150ms, todo afinado => 100%
    expect(result.accuracyPercent).toBe(100);
  });

  it('detecta tendencia de cantar acima do tom', () => {
    const measurements = [
      m(0, MeasurementStatus.TOO_HIGH, 70),
      m(100, MeasurementStatus.TOO_HIGH, 80),
      m(200, MeasurementStatus.TOO_HIGH, 75),
    ];
    const result = service.compute(measurements);
    expect(result.summary).toContain('acima do tom');
    expect(result.maxDeviationCents).toBe(80);
  });

  it('avalia permanencia na tonalidade (in key)', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 0, 'C'),
      m(100, MeasurementStatus.IN_TUNE, 0, 'E'),
      m(200, MeasurementStatus.IN_TUNE, 0, 'G'),
    ];
    const result = service.compute(measurements, {
      scaleRoot: 'C',
      scaleType: 'MAJOR',
    });
    expect(result.inKey).toBe(true);
    expect(result.inKeyPercent).toBe(100);
    expect(result.summary).toContain('dentro da tonalidade');
  });

  it('marca fora do tom quando a maioria das notas esta fora da escala', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 0, 'C#'),
      m(100, MeasurementStatus.IN_TUNE, 0, 'D#'),
      m(200, MeasurementStatus.IN_TUNE, 0, 'F#'),
    ];
    const result = service.compute(measurements, {
      scaleRoot: 'C',
      scaleType: 'MAJOR',
    });
    expect(result.inKey).toBe(false);
    expect(result.summary).toContain('saiu da tonalidade');
  });

  it('limita gaps grandes entre medicoes (maxFrameMs)', () => {
    const measurements = [
      m(0, MeasurementStatus.IN_TUNE, 0),
      m(100000, MeasurementStatus.IN_TUNE, 0), // gap enorme
    ];
    const result = service.compute(measurements, { maxFrameMs: 1000 });
    expect(result.timeInTuneMs).toBeLessThanOrEqual(1050);
  });
});
