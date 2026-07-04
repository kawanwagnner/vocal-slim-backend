import { BadRequestException, Injectable } from '@nestjs/common';
import {
  A4_FREQUENCY,
  A4_MIDI,
  NOTES,
  NOTE_ALIASES,
  NoteName,
  SCALE_INTERVALS,
  SEMITONES_PER_OCTAVE,
  ScaleType,
} from './music.constants';

export interface DetectedNote {
  note: NoteName;
  octave: number;
  /** Frequencia exata da nota mais proxima (Hz). */
  frequencyHz: number;
  /** Desvio em cents entre a frequencia de entrada e a nota mais proxima. */
  centsDeviation: number;
  /** Numero MIDI da nota mais proxima. */
  midi: number;
}

export type TuningLabel = 'IN_TUNE' | 'WARNING' | 'OUT_OF_TUNE';

/**
 * Servico de utilitarios musicais puros (sem estado, sem banco).
 * Toda a matematica de afinacao vive aqui e e coberta por testes unitarios.
 */
@Injectable()
export class MusicService {
  /** Lista canonica das 12 notas ocidentais. */
  getNotes(): readonly NoteName[] {
    return NOTES;
  }

  /** Normaliza uma string de nota para a forma canonica (sustenidos, maiuscula). */
  normalizeNote(note: string): NoteName {
    if (!note) {
      throw new BadRequestException('Nota nao informada.');
    }
    const upper = note.trim().toUpperCase();
    const canonical = (NOTE_ALIASES[upper] ?? upper) as NoteName;
    if (!NOTES.includes(canonical)) {
      throw new BadRequestException(`Nota invalida: "${note}".`);
    }
    return canonical;
  }

  /** Indice (0-11) de uma nota. */
  noteIndex(note: string): number {
    return NOTES.indexOf(this.normalizeNote(note));
  }

  /** Numero MIDI de nota+oitava. Ex.: A4 = 69, C4 = 60. */
  noteToMidi(note: string, octave: number): number {
    this.assertOctave(octave);
    return (octave + 1) * SEMITONES_PER_OCTAVE + this.noteIndex(note);
  }

  /** Converte nota + oitava para frequencia (Hz). */
  noteToFrequency(note: string, octave: number): number {
    const midi = this.noteToMidi(note, octave);
    return this.midiToFrequency(midi);
  }

  /** Converte um numero MIDI para frequencia (Hz). */
  midiToFrequency(midi: number): number {
    return A4_FREQUENCY * Math.pow(2, (midi - A4_MIDI) / SEMITONES_PER_OCTAVE);
  }

  /**
   * Converte uma frequencia (Hz) para a nota ocidental mais proxima,
   * informando oitava e desvio em cents.
   */
  frequencyToNote(frequencyHz: number): DetectedNote {
    if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
      throw new BadRequestException('Frequencia deve ser um numero positivo.');
    }

    const exactMidi =
      A4_MIDI +
      SEMITONES_PER_OCTAVE * this.log2(frequencyHz / A4_FREQUENCY);
    const midi = Math.round(exactMidi);
    const centsDeviation = this.round((exactMidi - midi) * 100, 2);

    const note = NOTES[((midi % 12) + 12) % 12];
    const octave = Math.floor(midi / SEMITONES_PER_OCTAVE) - 1;

    return {
      note,
      octave,
      frequencyHz: this.round(this.midiToFrequency(midi), 4),
      centsDeviation,
      midi,
    };
  }

  /**
   * Calcula o desvio em cents entre uma frequencia detectada e uma alvo.
   * Positivo = acima (sustenido), negativo = abaixo (bemol).
   * 100 cents = 1 semitom.
   */
  centsBetween(detectedHz: number, targetHz: number): number {
    if (detectedHz <= 0 || targetHz <= 0) {
      throw new BadRequestException(
        'Frequencias devem ser numeros positivos.',
      );
    }
    return this.round(1200 * this.log2(detectedHz / targetHz), 2);
  }

  /**
   * Desvio em cents entre uma frequencia detectada e uma nota alvo (nota+oitava).
   */
  centsFromNote(
    detectedHz: number,
    targetNote: string,
    targetOctave: number,
  ): number {
    const targetHz = this.noteToFrequency(targetNote, targetOctave);
    return this.centsBetween(detectedHz, targetHz);
  }

  /**
   * Classifica um desvio em cents segundo as tolerancias.
   *  |cents| <= tolerance        -> IN_TUNE
   *  tolerance < |cents| <= warn  -> WARNING
   *  |cents| > warn               -> OUT_OF_TUNE
   */
  classifyTuning(
    centsDeviation: number,
    toleranceCents: number,
    warningCents: number,
  ): TuningLabel {
    const abs = Math.abs(centsDeviation);
    if (abs <= toleranceCents) return 'IN_TUNE';
    if (abs <= warningCents) return 'WARNING';
    return 'OUT_OF_TUNE';
  }

  /** Retorna as notas que compoem uma escala/tonalidade. */
  getScaleNotes(root: string, type: ScaleType): NoteName[] {
    const rootIndex = this.noteIndex(root);
    const intervals = SCALE_INTERVALS[type];
    if (!intervals) {
      throw new BadRequestException(`Tipo de escala invalido: "${type}".`);
    }
    return intervals.map((semitones) => NOTES[(rootIndex + semitones) % 12]);
  }

  /** Indica se uma nota pertence a uma escala/tonalidade. */
  isNoteInScale(note: string, root: string, type: ScaleType): boolean {
    const target = this.normalizeNote(note);
    return this.getScaleNotes(root, type).includes(target);
  }

  /** Catalogo de escalas maiores e menores para todas as tonicas. */
  listScales(): Array<{ root: NoteName; type: ScaleType; notes: NoteName[] }> {
    const types: ScaleType[] = ['MAJOR', 'MINOR'];
    const scales: Array<{
      root: NoteName;
      type: ScaleType;
      notes: NoteName[];
    }> = [];
    for (const root of NOTES) {
      for (const type of types) {
        scales.push({ root, type, notes: this.getScaleNotes(root, type) });
      }
    }
    return scales;
  }

  // --------------------------- helpers ---------------------------

  private assertOctave(octave: number): void {
    if (!Number.isInteger(octave) || octave < -1 || octave > 10) {
      throw new BadRequestException(
        `Oitava invalida: ${octave} (esperado inteiro entre -1 e 10).`,
      );
    }
  }

  private log2(value: number): number {
    return Math.log(value) / Math.log(2);
  }

  private round(value: number, decimals: number): number {
    const factor = Math.pow(10, decimals);
    return Math.round(value * factor) / factor;
  }
}
