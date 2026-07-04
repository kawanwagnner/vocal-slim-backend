import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MusicService } from './music.service';
import {
  FrequencyToNoteQueryDto,
  NoteToFrequencyQueryDto,
  ScaleQueryDto,
} from './dto/music-query.dto';

@ApiTags('music')
@Controller('music')
export class MusicController {
  constructor(private readonly music: MusicService) {}

  @Get('notes')
  @ApiOperation({ summary: 'Lista as 12 notas ocidentais.' })
  getNotes() {
    return { notes: this.music.getNotes() };
  }

  @Get('scales')
  @ApiOperation({
    summary: 'Lista as escalas maiores e menores de todas as tonicas.',
  })
  getScales() {
    return { scales: this.music.listScales() };
  }

  @Get('note-to-frequency')
  @ApiOperation({ summary: 'Converte nota + oitava em frequencia (Hz).' })
  noteToFrequency(@Query() query: NoteToFrequencyQueryDto) {
    const note = this.music.normalizeNote(query.note);
    return {
      note,
      octave: query.octave,
      frequencyHz: this.music.noteToFrequency(query.note, query.octave),
    };
  }

  @Get('frequency-to-note')
  @ApiOperation({
    summary: 'Converte frequencia (Hz) na nota mais proxima + desvio em cents.',
  })
  frequencyToNote(@Query() query: FrequencyToNoteQueryDto) {
    return this.music.frequencyToNote(query.frequency);
  }

  @Get('scale')
  @ApiOperation({
    summary:
      'Retorna as notas de uma escala e, opcionalmente, se uma nota pertence a ela.',
  })
  scale(@Query() query: ScaleQueryDto) {
    const notes = this.music.getScaleNotes(query.root, query.type);
    const result: Record<string, unknown> = {
      root: this.music.normalizeNote(query.root),
      type: query.type,
      notes,
    };
    if (query.note) {
      result.note = this.music.normalizeNote(query.note);
      result.inScale = this.music.isNoteInScale(
        query.note,
        query.root,
        query.type,
      );
    }
    return result;
  }
}
