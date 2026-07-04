import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class FrequencyToNoteQueryDto {
  @ApiPropertyOptional({
    description: 'Frequencia em Hz a ser convertida na nota mais proxima.',
    example: 261.63,
  })
  @Transform(({ value }) => Number(value))
  @IsNumber()
  @Min(0.0001)
  frequency!: number;
}

export class NoteToFrequencyQueryDto {
  @ApiPropertyOptional({ description: 'Nota ocidental.', example: 'A' })
  @IsString()
  note!: string;

  @ApiPropertyOptional({ description: 'Oitava.', example: 4 })
  @Transform(({ value }) => Number(value))
  @IsNumber()
  octave!: number;
}

export class ScaleQueryDto {
  @ApiPropertyOptional({ description: 'Tonica da escala.', example: 'C' })
  @IsString()
  root!: string;

  @ApiPropertyOptional({
    description: 'Tipo da escala.',
    enum: ['MAJOR', 'MINOR'],
    example: 'MAJOR',
  })
  @IsIn(['MAJOR', 'MINOR'])
  type!: 'MAJOR' | 'MINOR';

  @ApiPropertyOptional({
    description: 'Nota opcional para checar pertencimento a escala.',
    example: 'E',
  })
  @IsOptional()
  @IsString()
  note?: string;
}
