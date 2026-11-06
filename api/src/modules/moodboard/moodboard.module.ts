import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { MoodboardController } from './controller/moodboard.controller';
import { MoodboardRepository } from './repository/moodboard.repository';
import { MoodboardService } from './service/moodboard.service';

@Module({
  controllers: [MoodboardController],
  providers: [MoodboardService, MoodboardRepository, PerfisGuard, JwtAuthGuard],
  exports: [MoodboardService],
})
export class MoodboardModule {}
