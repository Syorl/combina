import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { ContaModule } from '../conta/conta.module';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { AvaliacoesModule } from '../avaliacoes/avaliacoes.module';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { ContratacoesController } from './controller/contratacoes.controller';
import { ContratacoesRepository } from './repository/contratacoes.repository';
import { ContratacoesCronService } from './service/contratacoes-cron.service';
import { ContratacoesService } from './service/contratacoes.service';
import { ContratosService } from './service/contratos.service';

@Module({
  imports: [FornecedoresModule, NotificacoesModule, ContaModule, AuditoriaModule, AvaliacoesModule],
  controllers: [ContratacoesController],
  providers: [
    ContratacoesService,
    ContratosService,
    ContratacoesCronService,
    ContratacoesRepository,
    JwtAuthGuard,
  ],
  exports: [ContratacoesService, ContratosService, ContratacoesCronService, ContratacoesRepository],
})
export class ContratacoesModule {}
