import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { AdminFornecedoresController } from './controller/admin-fornecedores.controller';
import { FornecedoresController } from './controller/fornecedores.controller';
import { FornecedoresRepository } from './repository/fornecedores.repository';
import { FornecedoresService } from './service/fornecedores.service';

@Module({
  imports: [NotificacoesModule, PortfolioModule],
  controllers: [FornecedoresController, AdminFornecedoresController],
  providers: [FornecedoresService, FornecedoresRepository, PerfisGuard, JwtAuthGuard],
  exports: [FornecedoresService, FornecedoresRepository],
})
export class FornecedoresModule {}
