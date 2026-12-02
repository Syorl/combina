import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AvaliacoesController } from './controller/avaliacoes.controller';
import { ReputacaoController } from './controller/reputacao.controller';
import { AvaliacoesRepository } from './repository/avaliacoes.repository';
import { ReputacaoRepository } from './repository/reputacao.repository';
import { AvaliacoesService } from './service/avaliacoes.service';
import { ReputacaoService } from './service/reputacao.service';

@Module({
  imports: [FornecedoresModule, NotificacoesModule],
  controllers: [AvaliacoesController, ReputacaoController],
  providers: [
    AvaliacoesService,
    AvaliacoesRepository,
    ReputacaoService,
    ReputacaoRepository,
    JwtAuthGuard,
    PerfisGuard,
  ],
  exports: [AvaliacoesService, AvaliacoesRepository, ReputacaoService, ReputacaoRepository],
})
export class AvaliacoesModule {}
