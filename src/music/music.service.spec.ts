import { BadRequestException } from '@nestjs/common';
import { MusicService } from './music.service';

describe('MusicService', () => {
  let music: MusicService;

  beforeEach(() => {
    music = new MusicService();
  });

  describe('noteToFrequency', () => {
    it('retorna 440 Hz para A4 (referencia)', () => {
      expect(music.noteToFrequency('A', 4)).toBeCloseTo(440, 5);
    });

    it('retorna ~261.63 Hz para C4 (do central)', () => {
      expect(music.noteToFrequency('C', 4)).toBeCloseTo(261.6256, 3);
    });

    it('dobra a frequencia ao subir uma oitava', () => {
      expect(music.noteToFrequency('A', 5)).toBeCloseTo(880, 5);
    });

    it('normaliza bemois para sustenidos (Db4 == C#4)', () => {
      expect(music.noteToFrequency('Db', 4)).toBeCloseTo(
        music.noteToFrequency('C#', 4),
        6,
      );
    });

    it('lanca erro para nota invalida', () => {
      expect(() => music.noteToFrequency('H', 4)).toThrow(BadRequestException);
    });
  });

  describe('noteToMidi', () => {
    it('A4 = 69', () => expect(music.noteToMidi('A', 4)).toBe(69));
    it('C4 = 60', () => expect(music.noteToMidi('C', 4)).toBe(60));
    it('C-1 = 0', () => expect(music.noteToMidi('C', -1)).toBe(0));
  });

  describe('frequencyToNote', () => {
    it('mapeia 440 Hz para A4 sem desvio', () => {
      const result = music.frequencyToNote(440);
      expect(result.note).toBe('A');
      expect(result.octave).toBe(4);
      expect(result.centsDeviation).toBeCloseTo(0, 2);
    });

    it('mapeia 261.63 Hz para C4', () => {
      const result = music.frequencyToNote(261.63);
      expect(result.note).toBe('C');
      expect(result.octave).toBe(4);
    });

    it('detecta desvio positivo quando levemente acima', () => {
      // 445 Hz esta um pouco acima de A4 (440)
      const result = music.frequencyToNote(445);
      expect(result.note).toBe('A');
      expect(result.centsDeviation).toBeGreaterThan(0);
    });

    it('detecta desvio negativo quando levemente abaixo', () => {
      const result = music.frequencyToNote(435);
      expect(result.note).toBe('A');
      expect(result.centsDeviation).toBeLessThan(0);
    });

    it('lanca erro para frequencia nao positiva', () => {
      expect(() => music.frequencyToNote(0)).toThrow(BadRequestException);
      expect(() => music.frequencyToNote(-10)).toThrow(BadRequestException);
    });
  });

  describe('centsBetween', () => {
    it('retorna 0 para frequencias iguais', () => {
      expect(music.centsBetween(440, 440)).toBeCloseTo(0, 5);
    });

    it('retorna ~100 cents para um semitom acima', () => {
      const semitomAcima = music.noteToFrequency('A#', 4);
      expect(music.centsBetween(semitomAcima, 440)).toBeCloseTo(100, 1);
    });

    it('retorna ~-100 cents para um semitom abaixo', () => {
      const semitomAbaixo = music.noteToFrequency('G#', 4);
      expect(music.centsBetween(semitomAbaixo, 440)).toBeCloseTo(-100, 1);
    });

    it('retorna ~1200 cents para uma oitava acima', () => {
      expect(music.centsBetween(880, 440)).toBeCloseTo(1200, 1);
    });
  });

  describe('centsFromNote', () => {
    it('retorna ~0 quando a frequencia bate com a nota alvo', () => {
      const hz = music.noteToFrequency('C', 4);
      expect(music.centsFromNote(hz, 'C', 4)).toBeCloseTo(0, 2);
    });
  });

  describe('classifyTuning', () => {
    it('IN_TUNE dentro da tolerancia', () => {
      expect(music.classifyTuning(20, 25, 50)).toBe('IN_TUNE');
      expect(music.classifyTuning(-25, 25, 50)).toBe('IN_TUNE');
    });

    it('WARNING entre tolerancia e warning', () => {
      expect(music.classifyTuning(40, 25, 50)).toBe('WARNING');
      expect(music.classifyTuning(-50, 25, 50)).toBe('WARNING');
    });

    it('OUT_OF_TUNE acima do warning', () => {
      expect(music.classifyTuning(80, 25, 50)).toBe('OUT_OF_TUNE');
    });
  });

  describe('escalas', () => {
    it('C major contem C D E F G A B', () => {
      expect(music.getScaleNotes('C', 'MAJOR')).toEqual([
        'C',
        'D',
        'E',
        'F',
        'G',
        'A',
        'B',
      ]);
    });

    it('A minor contem A B C D E F G', () => {
      expect(music.getScaleNotes('A', 'MINOR')).toEqual([
        'A',
        'B',
        'C',
        'D',
        'E',
        'F',
        'G',
      ]);
    });

    it('isNoteInScale: E pertence a C major, F# nao', () => {
      expect(music.isNoteInScale('E', 'C', 'MAJOR')).toBe(true);
      expect(music.isNoteInScale('F#', 'C', 'MAJOR')).toBe(false);
    });

    it('listScales gera 24 escalas (12 maiores + 12 menores)', () => {
      expect(music.listScales()).toHaveLength(24);
    });
  });
});
