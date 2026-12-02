import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { SolicitacoesModule } from '../solicitacoes/solicitacoes.module';
import { CombosController, CombosFornecedorController } from './controller/combos.controller';
import { CombosRepository } from './repository/combos.repository';
import { CombosService } from './service/combos.service';

@Module({
  imports: [SolicitacoesModule, NotificacoesModule],
  controllers: [CombosFornecedorController, CombosController],
  providers: [CombosService, CombosRepository, PerfisGuard, JwtAuthGuard],
})
export class CombosModule {}
