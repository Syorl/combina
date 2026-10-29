import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { SolicitacoesModule } from '../solicitacoes/solicitacoes.module';
import { PropostasController } from './controller/propostas.controller';
import { PropostasRepository } from './repository/propostas.repository';
import { PropostasService } from './service/propostas.service';

@Module({
  imports: [SolicitacoesModule],
  controllers: [PropostasController],
  providers: [PropostasService, PropostasRepository, PerfisGuard, JwtAuthGuard],
  exports: [PropostasService, PropostasRepository],
})
export class PropostasModule {}
