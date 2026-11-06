import { Module } from '@nestjs/common';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AvaliacoesAgoraController } from './avaliacoes/avaliacoes-agora.controller';
import { AvaliacoesAgoraService } from './avaliacoes/avaliacoes-agora.service';
import { AvaliarItensController } from './avaliacoes/avaliar-itens.controller';
import { AdminAvaliacoesItensController } from './avaliacoes/admin-avaliacoes-itens.controller';
import { AvaliacoesItensFornecedorController } from './avaliacoes/avaliacoes-itens-fornecedor.controller';
import { ItensAgregadosController } from './avaliacoes/itens-agregados.controller';
import { AvaliacoesItensService } from './avaliacoes/avaliacoes-itens.service';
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
    AvaliarItensController,
    AdminAvaliacoesItensController,
    AvaliacoesItensFornecedorController,
    ItensAgregadosController,
  ],
  providers: [
    ChamadosService,
    GruposService,
    AvaliacoesAgoraService,
    AvaliacoesItensService,
    SelosAgoraService,
    AgoraSocketService,
    AgoraGateway,
  ],
  exports: [
    ChamadosService,
    GruposService,
    AvaliacoesAgoraService,
    AvaliacoesItensService,
    SelosAgoraService,
    AgoraSocketService,
  ],
})
export class AgoraGrupoModule {}
