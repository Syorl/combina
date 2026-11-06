import { Module } from '@nestjs/common';
import { AgoraClienteController } from './controller/agora-cliente.controller';
import { CalculadoraAgoraService } from './service/calculadora-agora.service';
import { InterpretadorAgoraService } from './service/interpretador-agora.service';

@Module({
  controllers: [AgoraClienteController],
  providers: [CalculadoraAgoraService, InterpretadorAgoraService],
  exports: [CalculadoraAgoraService, InterpretadorAgoraService],
})
export class AgoraModule {}
