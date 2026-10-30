import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AvaliacoesModule } from '../avaliacoes/avaliacoes.module';
import { EventosModule } from '../eventos/eventos.module';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { ServicosModule } from '../servicos/servicos.module';
import { SolicitacoesController } from './controller/solicitacoes.controller';
import { SolicitacoesRepository } from './repository/solicitacoes.repository';
import { SolicitacoesService } from './service/solicitacoes.service';

@Module({
  imports: [EventosModule, FornecedoresModule, ServicosModule, AvaliacoesModule],
  controllers: [SolicitacoesController],
  providers: [SolicitacoesService, SolicitacoesRepository, PerfisGuard, JwtAuthGuard],
  exports: [SolicitacoesService, SolicitacoesRepository],
})
export class SolicitacoesModule {}
