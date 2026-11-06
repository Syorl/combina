import { Module } from '@nestjs/common';
import { AgoraClienteController } from './controller/agora-cliente.controller';
import { AgoraFornecedorController } from './controller/agora-fornecedor.controller';
import { OfertasAgoraRepository } from './repository/ofertas-agora.repository';
import { CalculadoraAgoraService } from './service/calculadora-agora.service';
import { InterpretadorAgoraService } from './service/interpretador-agora.service';
import { ModoDemoService } from './service/modo-demo.service';
import { OfertasAgoraService } from './service/ofertas-agora.service';

@Module({
  controllers: [AgoraClienteController, AgoraFornecedorController],
  providers: [
    CalculadoraAgoraService,
    InterpretadorAgoraService,
    OfertasAgoraRepository,
    OfertasAgoraService,
    ModoDemoService,
  ],
  exports: [
    CalculadoraAgoraService,
    InterpretadorAgoraService,
    OfertasAgoraService,
    ModoDemoService,
  ],
})
export class AgoraModule {}
