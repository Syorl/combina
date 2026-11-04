import { Module } from '@nestjs/common';
import { FornecedoresModule } from '../fornecedores/fornecedores.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { ModeracaoController } from './controller/moderacao.controller';
import { ModeracaoRepository } from './repository/moderacao.repository';
import { ModeracaoService } from './service/moderacao.service';

@Module({
  imports: [FornecedoresModule, NotificacoesModule],
  controllers: [ModeracaoController],
  providers: [ModeracaoService, ModeracaoRepository],
  exports: [ModeracaoService, ModeracaoRepository],
})
export class ModeracaoModule {}
