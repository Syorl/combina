import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../shared/guards/jwt-opcional.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { ArquivosController } from './controller/arquivos.controller';
import { PortfolioController } from './controller/portfolio.controller';
import { PortfolioRepository } from './repository/portfolio.repository';
import { ArmazenamentoService } from './service/armazenamento.service';
import { PortfolioService } from './service/portfolio.service';

@Module({
  controllers: [PortfolioController, ArquivosController],
  providers: [PortfolioService, PortfolioRepository, ArmazenamentoService, PerfisGuard, JwtAuthGuard, JwtOpcionalGuard],
  exports: [PortfolioService],
})
export class PortfolioModule {}
