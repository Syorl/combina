import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { ContaModule } from '../conta/conta.module';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { ContratacoesController } from './controller/contratacoes.controller';
import { ContratacoesRepository } from './repository/contratacoes.repository';
import { ContratacoesCronService } from './service/contratacoes-cron.service';
import { ContratacoesService } from './service/contratacoes.service';

@Module({
  imports: [FornecedoresModule, NotificacoesModule, ContaModule],
  controllers: [ContratacoesController],
  providers: [
    ContratacoesService,
    ContratacoesCronService,
    ContratacoesRepository,
    JwtAuthGuard,
  ],
  exports: [ContratacoesService, ContratacoesCronService, ContratacoesRepository],
})
export class ContratacoesModule {}
