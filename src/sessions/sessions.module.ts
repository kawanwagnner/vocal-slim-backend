import { Module } from '@nestjs/common';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { MusicModule } from '../music/music.module';
import { MeasurementsModule } from '../measurements/measurements.module';

@Module({
  imports: [MusicModule, MeasurementsModule],
  controllers: [SessionsController],
  providers: [SessionsService],
})
export class SessionsModule {}
