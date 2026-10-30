import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { EventosModule } from '../eventos/eventos.module';
import { LocalidadesModule } from '../localidades/localidades.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { AdminFornecedoresController } from './controller/admin-fornecedores.controller';
import { AgendaFornecedorController } from './controller/agenda-fornecedor.controller';
import { FornecedoresController } from './controller/fornecedores.controller';
import { FornecedoresRepository } from './repository/fornecedores.repository';
import { AgendaFornecedorService } from './service/agenda-fornecedor.service';
import { FornecedoresService } from './service/fornecedores.service';

@Module({
  imports: [NotificacoesModule, PortfolioModule, LocalidadesModule, EventosModule],
  controllers: [AgendaFornecedorController, AdminFornecedoresController, FornecedoresController],
  providers: [
    FornecedoresService,
    FornecedoresRepository,
    AgendaFornecedorService,
    PerfisGuard,
    JwtAuthGuard,
  ],
  exports: [FornecedoresService, FornecedoresRepository, AgendaFornecedorService],
})
export class FornecedoresModule {}
