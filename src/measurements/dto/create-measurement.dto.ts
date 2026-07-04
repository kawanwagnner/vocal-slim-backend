import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MeasurementStatus } from '@prisma/client';

export class CreateMeasurementDto {
  @ApiProperty({
    description: 'Timestamp relativo ao inicio da sessao (ms).',
    example: 1500,
  })
  @IsInt()
  @Min(0)
  timestampMs!: number;

  @ApiProperty({ description: 'Frequencia detectada (Hz).', example: 261.63 })
  @IsNumber()
  @Min(0)
  frequencyHz!: number;

  @ApiPropertyOptional({ description: 'Nota detectada.', example: 'C' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  detectedNote?: string;

  @ApiPropertyOptional({ description: 'Oitava detectada.', example: 4 })
  @IsOptional()
  @IsInt()
  @Min(-1)
  @Max(10)
  detectedOctave?: number;

  @ApiPropertyOptional({
    description: 'Desvio em cents informado pelo front (opcional).',
    example: 12.5,
  })
  @IsOptional()
  @IsNumber()
  centsDeviation?: number;

  @ApiPropertyOptional({ description: 'Nota alvo no instante.', example: 'C' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  targetNote?: string;

  @ApiPropertyOptional({ description: 'Oitava alvo no instante.', example: 4 })
  @IsOptional()
  @IsInt()
  @Min(-1)
  @Max(10)
  targetOctave?: number;

  @ApiPropertyOptional({
    description:
      'Status informado pelo front. Se ausente, o back calcula a partir do desvio.',
    enum: MeasurementStatus,
  })
  @IsOptional()
  @IsEnum(MeasurementStatus)
  status?: MeasurementStatus;
}

/**
 * Permite enviar uma unica medicao ou um lote (batch) de medicoes.
 */
export class CreateMeasurementsBatchDto {
  @ApiProperty({ type: [CreateMeasurementDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => CreateMeasurementDto)
  measurements!: CreateMeasurementDto[];
}
