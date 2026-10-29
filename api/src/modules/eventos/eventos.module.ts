import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { EventosController } from './controller/eventos.controller';
import { EventosRepository } from './repository/eventos.repository';
import { EventosService } from './service/eventos.service';

@Module({
  controllers: [EventosController],
  providers: [EventosService, EventosRepository, PerfisGuard, JwtAuthGuard],
  exports: [EventosService, EventosRepository],
})
export class EventosModule {}
