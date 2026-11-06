import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { ComboAgora } from '../agora.constants';
import { CalcularAgoraDto } from '../dto/calcular-agora.dto';
import { InterpretarFraseDto } from '../dto/interpretar-frase.dto';
import {
  CalculadoraAgoraService,
  ResultadoCalculadora,
} from '../service/calculadora-agora.service';
import {
  InterpretadorAgoraService,
  RascunhoFraseAgora,
} from '../service/interpretador-agora.service';

@Controller('agora')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class AgoraClienteController {
  constructor(
    private readonly calculadoraService: CalculadoraAgoraService,
    private readonly interpretadorService: InterpretadorAgoraService,
  ) {}

  @Get('combos')
  listarCombos(): ComboAgora[] {
    return this.calculadoraService.listarCombos();
  }

  @Post('calcular')
  @HttpCode(HttpStatus.OK)
  calcular(@Body() dto: CalcularAgoraDto): ResultadoCalculadora {
    return this.calculadoraService.calcular(dto);
  }

  @Post('interpretar')
  @HttpCode(HttpStatus.OK)
  interpretar(@Body() dto: InterpretarFraseDto): RascunhoFraseAgora {
    return this.interpretadorService.interpretar(dto);
  }
}
