import { Module } from '@nestjs/common';
import { MeasurementsService } from './measurements.service';
import { SessionMetricsService } from './session-metrics.service';
import { MusicModule } from '../music/music.module';

@Module({
  imports: [MusicModule],
  providers: [MeasurementsService, SessionMetricsService],
  exports: [MeasurementsService, SessionMetricsService],
})
export class MeasurementsModule {}
