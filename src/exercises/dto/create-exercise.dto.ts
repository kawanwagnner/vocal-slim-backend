import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ScaleType } from '@prisma/client';

export class CreateExerciseStepDto {
  @ApiProperty({ description: 'Ordem do passo (0-based ou 1-based).', example: 1 })
  @IsInt()
  @Min(0)
  order!: number;

  @ApiProperty({ description: 'Nota alvo.', example: 'C' })
  @IsString()
  @MinLength(1)
  @MaxLength(3)
  note!: string;

  @ApiProperty({ description: 'Oitava alvo.', example: 4 })
  @IsInt()
  @Min(-1)
  @Max(10)
  octave!: number;

  @ApiPropertyOptional({ description: 'Duracao sugerida (ms).', example: 2000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationMs?: number;

  @ApiPropertyOptional({ description: 'Rotulo amigavel do passo.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;
}

export class CreateExerciseDto {
  @ApiProperty({ description: 'Nome do exercicio.', example: 'Escala de Do maior' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ description: 'Descricao do exercicio.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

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
    description: 'Tolerancia em cents para considerar afinado.',
    example: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  toleranceCents?: number;

  @ApiPropertyOptional({
    description: 'Limite em cents para "atencao".',
    example: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(400)
  warningCents?: number;

  @ApiProperty({ type: [CreateExerciseStepDto], description: 'Sequencia de notas alvo.' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateExerciseStepDto)
  steps!: CreateExerciseStepDto[];
}
