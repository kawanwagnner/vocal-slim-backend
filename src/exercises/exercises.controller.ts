import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ExercisesService } from './exercises.service';
import { CreateExerciseDto } from './dto/create-exercise.dto';

@ApiTags('exercises')
@Controller('exercises')
export class ExercisesController {
  constructor(private readonly exercises: ExercisesService) {}

  @Post()
  @ApiOperation({ summary: 'Cria um exercicio com sua sequencia de notas alvo.' })
  create(@Body() dto: CreateExerciseDto) {
    return this.exercises.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Lista todos os exercicios.' })
  findAll() {
    return this.exercises.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalha um exercicio por id.' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.exercises.findOne(id);
  }
}
