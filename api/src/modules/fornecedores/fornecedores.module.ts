import { Module, forwardRef } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../shared/guards/jwt-opcional.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AdminGestaoModule } from '../admin/admin.module';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { EventosModule } from '../eventos/eventos.module';
import { LocalidadesModule } from '../localidades/localidades.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { AdminFornecedoresController } from './controller/admin-fornecedores.controller';
import { AgendaFornecedorController } from './controller/agenda-fornecedor.controller';
import { FornecedoresController } from './controller/fornecedores.controller';
import { MeFornecedorController } from './controller/me-fornecedor.controller';
import { PublicoController } from './controller/publico.controller';
import { ModelosPropostaController } from './modelos-proposta/controller/modelos-proposta.controller';
import { ModelosPropostaRepository } from './modelos-proposta/repository/modelos-proposta.repository';
import { ModelosPropostaService } from './modelos-proposta/service/modelos-proposta.service';
import { RespostasRapidasController } from './respostas-rapidas/controller/respostas-rapidas.controller';
import { RespostasRapidasRepository } from './respostas-rapidas/repository/respostas-rapidas.repository';
import { RespostasRapidasService } from './respostas-rapidas/service/respostas-rapidas.service';
import { FornecedoresRepository } from './repository/fornecedores.repository';
import { AgendaFornecedorService } from './service/agenda-fornecedor.service';
import { FinanceiroFornecedorService } from './service/financeiro-fornecedor.service';
import { FornecedoresService } from './service/fornecedores.service';
import { MetricasFornecedorService } from './service/metricas-fornecedor.service';
import { PacotesFornecedorService } from './service/pacotes-fornecedor.service';
import { VerificacaoFornecedorService } from './service/verificacao-fornecedor.service';

@Module({
  imports: [
    NotificacoesModule,
    PortfolioModule,
    LocalidadesModule,
    EventosModule,
    AuditoriaModule,
    forwardRef(() => AdminGestaoModule),
  ],
  controllers: [
    MeFornecedorController,
    AgendaFornecedorController,
    AdminFornecedoresController,
    FornecedoresController,
    PublicoController,
    RespostasRapidasController,
    ModelosPropostaController,
  ],
  providers: [
    FornecedoresService,
    FornecedoresRepository,
    AgendaFornecedorService,
    PacotesFornecedorService,
    FinanceiroFornecedorService,
    MetricasFornecedorService,
    VerificacaoFornecedorService,
    RespostasRapidasRepository,
    RespostasRapidasService,
    ModelosPropostaRepository,
    ModelosPropostaService,
    PerfisGuard,
    JwtAuthGuard,
    JwtOpcionalGuard,
  ],
  exports: [
    FornecedoresService,
    FornecedoresRepository,
    AgendaFornecedorService,
    PacotesFornecedorService,
    FinanceiroFornecedorService,
    MetricasFornecedorService,
    VerificacaoFornecedorService,
    RespostasRapidasService,
    ModelosPropostaService,
  ],
})
export class FornecedoresModule {}
