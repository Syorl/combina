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
import { AgoraClienteService } from '../service/agora-cliente.service';

@Controller('agora')
export class AgoraClienteController {
  constructor(private readonly clienteService: AgoraClienteService) {}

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
  obterCardapio(@Param('id', ParseUUIDPipe) id: string, @Query('ordenacao') ordenacao?: string) {
    return this.clienteService.obterCardapio(id, ordenacao);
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
