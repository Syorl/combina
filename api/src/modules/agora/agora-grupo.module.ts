import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AvaliacoesAgoraController } from './avaliacoes/avaliacoes-agora.controller';
import { AvaliacoesAgoraService } from './avaliacoes/avaliacoes-agora.service';
import { ChamadosFornecedorController } from './chamados/chamados-fornecedor.controller';
import { ChamadosController } from './chamados/chamados.controller';
import { ChamadosService } from './chamados/chamados.service';
import { ConvitePublicoController } from './grupos/convite-publico.controller';
import { GruposController } from './grupos/grupos.controller';
import { GruposService } from './grupos/grupos.service';
import { SelosAgoraService } from './selos/selos-agora.service';
import { AgoraSocketService } from './socket/agora-socket.service';
import { AgoraGateway } from './socket/agora.gateway';

@Module({
  imports: [PrismaModule, NotificacoesModule],
  controllers: [
    ChamadosController,
    ChamadosFornecedorController,
    GruposController,
    ConvitePublicoController,
    AvaliacoesAgoraController,
  ],
  providers: [
    ChamadosService,
    GruposService,
    AvaliacoesAgoraService,
    SelosAgoraService,
    AgoraSocketService,
    AgoraGateway,
  ],
  exports: [
    ChamadosService,
    GruposService,
    AvaliacoesAgoraService,
    SelosAgoraService,
    AgoraSocketService,
  ],
})
export class AgoraGrupoModule {}
