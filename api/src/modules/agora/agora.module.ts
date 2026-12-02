import { Module } from '@nestjs/common';
import { AgoraGrupoModule } from './agora-grupo.module';
import { CuponsModule } from '../cupons/cupons.module';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../shared/guards/jwt-opcional.guard';
import { PerfisGuard } from '../../shared/guards/perfis.guard';
import { ChatModule } from '../chat/chat.module';
import { AvaliacoesModule } from '../avaliacoes/avaliacoes.module';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AgoraArquivosController } from './controller/agora-arquivos.controller';
import { AgoraClienteController } from './controller/agora-cliente.controller';
import { AgoraFornecedorController } from './controller/agora-fornecedor.controller';
import { AgoraExtrasClienteController } from './controller/agora-extras-cliente.controller';
import { AgoraExtrasFornecedorController } from './controller/agora-extras-fornecedor.controller';
import { OfertasAgoraRepository } from './repository/ofertas-agora.repository';
import { CalculadoraAgoraService } from './service/calculadora-agora.service';
import { InterpretadorAgoraService } from './service/interpretador-agora.service';
import { ModoDemoService } from './service/modo-demo.service';
import { OfertasAgoraService } from './service/ofertas-agora.service';
import { AgoraRepository } from './repository/agora.repository';
import { AgoraClienteService } from './service/agora-cliente.service';
import { AgoraCronService } from './service/agora-cron.service';
import { AgoraEventosService } from './service/agora-eventos.service';
import { AgoraFornecedorService } from './service/agora-fornecedor.service';
import { ArmazenamentoAgoraService } from './service/armazenamento-agora.service';

@Module({
  imports: [NotificacoesModule, ChatModule, CuponsModule, AgoraGrupoModule, AvaliacoesModule],
  controllers: [
    AgoraFornecedorController,
    AgoraClienteController,
    AgoraArquivosController,
    AgoraExtrasClienteController,
    AgoraExtrasFornecedorController,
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
    CalculadoraAgoraService,
    InterpretadorAgoraService,
    OfertasAgoraRepository,
    OfertasAgoraService,
    ModoDemoService,
  ],
  exports: [
    AgoraRepository,
    AgoraFornecedorService,
    AgoraClienteService,
    AgoraEventosService,
    CalculadoraAgoraService,
    InterpretadorAgoraService,
    OfertasAgoraService,
    ModoDemoService,
  ],
})
export class AgoraModule {}
