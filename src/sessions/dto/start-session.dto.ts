import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ScaleType } from '@prisma/client';

export class StartSessionTargetNoteDto {
  @ApiPropertyOptional({ description: 'Ordem na sequencia.', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;

  @ApiPropertyOptional({ description: 'Nota alvo.', example: 'C' })
  @IsString()
  @MaxLength(3)
  note!: string;

  @ApiPropertyOptional({ description: 'Oitava alvo.', example: 4 })
  @IsInt()
  @Min(-1)
  @Max(10)
  octave!: number;

  @ApiPropertyOptional({ description: 'Duracao sugerida (ms).' })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationMs?: number;
}

export class StartSessionDto {
  @ApiPropertyOptional({
    description: 'Usuario dono da sessao. Ausente = sessao anonima.',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    description:
      'Exercicio base. Se informado, as notas alvo e tolerancias sao herdadas dele.',
  })
  @IsOptional()
  @IsUUID()
  exerciseId?: string;

  @ApiPropertyOptional({ description: 'Tonica da tonalidade.', example: 'C' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  scaleRoot?: string;

  @ApiPropertyOptional({ enum: ScaleType, example: ScaleType.MAJOR })
  @IsOptional()
  @IsEnum(ScaleType)
  scaleType?: ScaleType;

  @ApiPropertyOptional({
    description: 'Tolerancia em cents (sobrescreve a do exercicio).',
    example: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  toleranceCents?: number;

  @ApiPropertyOptional({
    description: 'Limite de "atencao" em cents.',
    example: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(400)
  warningCents?: number;

  @ApiPropertyOptional({
    type: [StartSessionTargetNoteDto],
    description:
      'Sequencia de notas alvo (usada quando nao ha exercicio informado).',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StartSessionTargetNoteDto)
  targetNotes?: StartSessionTargetNoteDto[];
}
