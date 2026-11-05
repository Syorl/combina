import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { ContratacoesModule } from '../contratacoes/contratacoes.module';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { SolicitacoesModule } from '../solicitacoes/solicitacoes.module';
import { PropostasController } from './controller/propostas.controller';
import { PropostasRepository } from './repository/propostas.repository';
import { PropostasService } from './service/propostas.service';

@Module({
  imports: [
    SolicitacoesModule,
    FornecedoresModule,
    NotificacoesModule,
    ContratacoesModule,
  ],
  controllers: [PropostasController],
  providers: [PropostasService, PropostasRepository, PerfisGuard, JwtAuthGuard],
  exports: [PropostasService, PropostasRepository],
})
export class PropostasModule {}
