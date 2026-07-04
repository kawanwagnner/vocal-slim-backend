import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionsService } from './sessions.service';
import { StartSessionDto } from './dto/start-session.dto';
import { CreateMeasurementsBatchDto } from '../measurements/dto/create-measurement.dto';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post('start')
  @ApiOperation({ summary: 'Inicia uma sessao de treino (anonima ou de usuario).' })
  start(@Body() dto: StartSessionDto) {
    return this.sessions.start(dto);
  }

  @Post(':id/measurements')
  @ApiOperation({ summary: 'Envia uma ou mais medicoes de pitch para a sessao.' })
  addMeasurements(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateMeasurementsBatchDto,
  ) {
    return this.sessions.addMeasurements(id, dto);
  }

  @Post(':id/finish')
  @ApiOperation({ summary: 'Finaliza a sessao e calcula o resultado.' })
  finish(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.sessions.finish(id);
  }

  @Get(':id/result')
  @ApiOperation({
    summary:
      'Retorna o resultado da sessao (consolidado se finalizada, previa se ativa).',
  })
  getResult(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.sessions.getResult(id);
  }
}
