import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { JwtOpcionalGuard } from '../../../shared/guards/jwt-opcional.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { ConsultaAbertosAgoraDto } from '../dto/abertos-agora.dto';
import { CancelarPedidoAgoraDto, CriarPedidoAgoraDto } from '../dto/pedido-agora.dto';
import { ComboAgora } from '../agora.constants';
import { CalcularAgoraDto } from '../dto/calcular-agora.dto';
import { InterpretarFraseDto } from '../dto/interpretar-frase.dto';
import { ListarOfertasFiltroDto } from '../dto/listar-ofertas-filtro.dto';
import { AgoraClienteService } from '../service/agora-cliente.service';
import { CalculadoraAgoraService, type ResultadoCalculadora } from '../service/calculadora-agora.service';
import { InterpretadorAgoraService, type RascunhoFraseAgora } from '../service/interpretador-agora.service';
import { type OfertaAgoraResposta, OfertasAgoraService } from '../service/ofertas-agora.service';

@Controller('agora')
export class AgoraClienteController {
  constructor(
    private readonly clienteService: AgoraClienteService,
    private readonly calculadoraService: CalculadoraAgoraService,
    private readonly interpretadorService: InterpretadorAgoraService,
    private readonly ofertasService: OfertasAgoraService,
  ) {}

  // Combos, calculadora, frase e ofertas (f8-03): só organizador.
  @Get('combos')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  listarCombos(): ComboAgora[] {
    return this.calculadoraService.listarCombos();
  }

  @Post('calcular')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  calcular(@Body() dto: CalcularAgoraDto): ResultadoCalculadora {
    return this.calculadoraService.calcular(dto);
  }

  @Post('interpretar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  interpretar(@Body() dto: InterpretarFraseDto): RascunhoFraseAgora {
    return this.interpretadorService.interpretar(dto);
  }

  @Get('ofertas')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  listarOfertas(@Query() filtro: ListarOfertasFiltroDto): Promise<OfertaAgoraResposta[]> {
    return this.ofertasService.listarOfertasNoRaio(filtro);
  }

  // ---------------------------------------------------------------------------
  // Abertos Agora e Cardápio (Consulta pública / cliente)
  // ---------------------------------------------------------------------------

  @Get('abertos')
  @UseGuards(JwtOpcionalGuard)
  listarAbertos(@Query() dto: ConsultaAbertosAgoraDto) {
    return this.clienteService.listarAbertos(dto);
  }

  @Get('fornecedores/:id/cardapio')
  @UseGuards(JwtOpcionalGuard)
  obterCardapio(@Param('id', ParseUUIDPipe) id: string) {
    return this.clienteService.obterCardapio(id);
  }

  // ---------------------------------------------------------------------------
  // Pedidos do Cliente
  // ---------------------------------------------------------------------------

  @Post('pedidos')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  criarPedido(@Req() req: RequestAutenticada, @Body() dto: CriarPedidoAgoraDto) {
    return this.clienteService.criarPedido(req.usuario.id, dto);
  }

  @Get('pedidos')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  listarMeusPedidos(@Req() req: RequestAutenticada) {
    return this.clienteService.listarMeusPedidos(req.usuario.id);
  }

  /**
   * Rota fixa: deve vir antes de `GET pedidos/:id` para evitar colisão de rota.
   */
  @Get('pedidos/ultimo-repetivel')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  obterUltimoRepetivel(@Req() req: RequestAutenticada) {
    return this.clienteService.obterUltimoRepetivel(req.usuario.id);
  }

  @Get('pedidos/:id')
  @UseGuards(JwtAuthGuard)
  obterPedido(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.clienteService.obterPedido(req.usuario.id, id);
  }

  @Post('pedidos/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  cancelarPedido(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelarPedidoAgoraDto,
  ) {
    return this.clienteService.cancelarPedido(req.usuario.id, id, dto);
  }
}
