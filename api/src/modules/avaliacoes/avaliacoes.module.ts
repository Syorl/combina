import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AvaliacoesController } from './controller/avaliacoes.controller';
import { AvaliacoesRepository } from './repository/avaliacoes.repository';
import { AvaliacoesService } from './service/avaliacoes.service';

@Module({
  imports: [FornecedoresModule, NotificacoesModule],
  controllers: [AvaliacoesController],
  providers: [AvaliacoesService, AvaliacoesRepository, JwtAuthGuard, PerfisGuard],
  exports: [AvaliacoesService, AvaliacoesRepository],
})
export class AvaliacoesModule {}
