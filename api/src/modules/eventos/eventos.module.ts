import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { EquipeModule } from '../equipe/equipe.module';
import { LocalidadesModule } from '../localidades/localidades.module';
import { EventosController } from './controller/eventos.controller';
import { EventosRepository } from './repository/eventos.repository';
import { EventosService } from './service/eventos.service';

@Module({
  imports: [EquipeModule, LocalidadesModule],
  controllers: [EventosController],
  providers: [EventosService, EventosRepository, PerfisGuard, JwtAuthGuard],
  exports: [EventosService, EventosRepository],
})
export class EventosModule {}
