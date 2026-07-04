/**
 * Constantes e tipos do dominio musical.
 *
 * Convencao:
 *  - Notas ocidentais com sustenidos (#). Bemois sao normalizados para sustenidos.
 *  - Referencia de afinacao: A4 = 440 Hz (padrao internacional ISO 16).
 *  - MIDI: A4 = nota 69.  freq = 440 * 2^((midi - 69) / 12)
 */

export const A4_FREQUENCY = 440;
export const A4_MIDI = 69;
export const SEMITONES_PER_OCTAVE = 12;

/** As 12 notas ocidentais, indexadas (C = 0 ... B = 11). */
export const NOTES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export type NoteName = (typeof NOTES)[number];

/** Mapeia bemois e variacoes para a forma canonica em sustenidos. */
export const NOTE_ALIASES: Record<string, NoteName> = {
  DB: 'C#',
  EB: 'D#',
  FB: 'E',
  'E#': 'F',
  GB: 'F#',
  AB: 'G#',
  BB: 'A#',
  CB: 'B',
  'B#': 'C',
};

export type ScaleType = 'MAJOR' | 'MINOR';

/** Intervalos (em semitons a partir da tonica) das escalas suportadas no MVP. */
export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  // Maior natural (Jonio)
  MAJOR: [0, 2, 4, 5, 7, 9, 11],
  // Menor natural (Eolio)
  MINOR: [0, 2, 3, 5, 7, 8, 10],
};
