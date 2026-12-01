import { Module, forwardRef } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { AdminGestaoModule } from '../admin/admin.module';
import { ContratacoesModule } from '../contratacoes/contratacoes.module';
import { CuponsModule } from '../cupons/cupons.module';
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
    CuponsModule,
    forwardRef(() => AdminGestaoModule),
  ],
  controllers: [PropostasController],
  providers: [PropostasService, PropostasRepository, PerfisGuard, JwtAuthGuard],
  exports: [PropostasService, PropostasRepository],
})
export class PropostasModule {}
