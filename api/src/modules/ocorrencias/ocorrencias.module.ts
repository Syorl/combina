import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AdminOcorrenciasController } from './controller/admin-ocorrencias.controller';
import { OcorrenciasController } from './controller/ocorrencias.controller';
import { OcorrenciasRepository } from './repository/ocorrencias.repository';
import { OcorrenciasService } from './service/ocorrencias.service';

@Module({
  imports: [NotificacoesModule, AuditoriaModule],
  controllers: [OcorrenciasController, AdminOcorrenciasController],
  providers: [
    OcorrenciasService,
    OcorrenciasRepository,
    PerfisGuard,
    JwtAuthGuard,
  ],
  exports: [OcorrenciasService, OcorrenciasRepository],
})
export class OcorrenciasModule {}
