import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../shared/guards/jwt-opcional.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { ChatModule } from '../chat/chat.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AgoraArquivosController } from './controller/agora-arquivos.controller';
import { AgoraClienteController } from './controller/agora-cliente.controller';
import { AgoraFornecedorController } from './controller/agora-fornecedor.controller';
import { AgoraRepository } from './repository/agora.repository';
import { AgoraClienteService } from './service/agora-cliente.service';
import { AgoraCronService } from './service/agora-cron.service';
import { AgoraEventosService } from './service/agora-eventos.service';
import { AgoraFornecedorService } from './service/agora-fornecedor.service';
import { ArmazenamentoAgoraService } from './service/armazenamento-agora.service';

@Module({
  imports: [NotificacoesModule, ChatModule],
  controllers: [
    AgoraFornecedorController,
    AgoraClienteController,
    AgoraArquivosController,
  ],
  providers: [
    AgoraRepository,
    AgoraFornecedorService,
    AgoraClienteService,
    AgoraCronService,
    AgoraEventosService,
    ArmazenamentoAgoraService,
    PerfisGuard,
    JwtAuthGuard,
    JwtOpcionalGuard,
  ],
  exports: [
    AgoraRepository,
    AgoraFornecedorService,
    AgoraClienteService,
    AgoraEventosService,
  ],
})
export class AgoraModule {}
