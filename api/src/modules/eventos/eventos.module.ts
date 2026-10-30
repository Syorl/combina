import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { EquipeModule } from '../equipe/equipe.module';
import { LocalidadesModule } from '../localidades/localidades.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { EventosController } from './controller/eventos.controller';
import { EventosRepository } from './repository/eventos.repository';
import { MudancaDataRepository } from './repository/mudanca-data.repository';
import { EventosService } from './service/eventos.service';
import { MudancaDataService } from './service/mudanca-data.service';

@Module({
  imports: [EquipeModule, LocalidadesModule, NotificacoesModule, AuditoriaModule],
  controllers: [EventosController],
  providers: [
    EventosService,
    EventosRepository,
    MudancaDataService,
    MudancaDataRepository,
    PerfisGuard,
    JwtAuthGuard,
  ],
  exports: [EventosService, EventosRepository, MudancaDataService, MudancaDataRepository],
})
export class EventosModule {}
