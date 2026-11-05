import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { AdminOperacaoRepository } from './repository/admin-operacao.repository';
import { AdminAtencaoService } from './service/admin-atencao.service';
import { AdminFinanceiroService } from './service/admin-financeiro.service';
import { AdminContratacoesService } from './service/admin-contratacoes.service';
import { AdminRelatoriosService } from './service/admin-relatorios.service';
import { AdminAtencaoController } from './controller/admin-atencao.controller';
import { AdminFinanceiroController } from './controller/admin-financeiro.controller';
import { AdminContratacoesController } from './controller/admin-contratacoes.controller';
import { AdminEventosAgendaController } from './controller/admin-eventos-agenda.controller';
import { AdminRelatoriosController } from './controller/admin-relatorios.controller';

@Module({
  imports: [PrismaModule, AuditoriaModule],
  controllers: [
    AdminAtencaoController,
    AdminFinanceiroController,
    AdminContratacoesController,
    AdminEventosAgendaController,
    AdminRelatoriosController,
  ],
  providers: [
    AdminOperacaoRepository,
    AdminAtencaoService,
    AdminFinanceiroService,
    AdminContratacoesService,
    AdminRelatoriosService,
  ],
  exports: [
    AdminOperacaoRepository,
    AdminAtencaoService,
    AdminFinanceiroService,
    AdminContratacoesService,
    AdminRelatoriosService,
  ],
})
export class AdminOperacaoModule {}
