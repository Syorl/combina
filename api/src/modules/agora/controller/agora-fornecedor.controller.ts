import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { PerfilUsuario, StatusPedidoAgora } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarDisponibilidadeDto } from '../dto/disponibilidade.dto';
import { AtualizarItemAgoraDto, CriarItemAgoraDto } from '../dto/item-agora.dto';
import { CancelarPedidoAgoraDto, RecusarPedidoAgoraDto } from '../dto/pedido-agora.dto';
import { AgoraFornecedorService } from '../service/agora-fornecedor.service';
import { CriarOfertaAgoraDto } from '../dto/criar-oferta-agora.dto';
import { type OfertaAgoraResposta, OfertasAgoraService } from '../service/ofertas-agora.service';
import { TAMANHO_MAXIMO_FOTO_AGORA } from '../service/armazenamento-agora.service';

@Controller('agora/fornecedor')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class AgoraFornecedorController {
  constructor(
    private readonly fornecedorService: AgoraFornecedorService,
    private readonly ofertasService: OfertasAgoraService,
  ) {}

  // ---------------------------------------------------------------------------
  // Disponibilidade
  // ---------------------------------------------------------------------------

  @Get('disponibilidade')
  obterDisponibilidade(@Req() req: RequestAutenticada) {
    return this.fornecedorService.obterDisponibilidade(req.usuario.id);
  }

  @Put('disponibilidade')
  atualizarDisponibilidade(
    @Req() req: RequestAutenticada,
    @Body() dto: AtualizarDisponibilidadeDto,
  ) {
    return this.fornecedorService.atualizarDisponibilidade(req.usuario.id, dto);
  }

  // ---------------------------------------------------------------------------
  // Resumo do Dia
  // ---------------------------------------------------------------------------

  @Get('resumo')
  obterResumo(@Req() req: RequestAutenticada) {
    return this.fornecedorService.obterResumo(req.usuario.id);
  }

  // ---------------------------------------------------------------------------
  // Cardápio / Itens
  // ---------------------------------------------------------------------------

  @Get('itens')
  listarItens(@Req() req: RequestAutenticada) {
    return this.fornecedorService.listarItens(req.usuario.id);
  }

  @Post('itens')
  criarItem(@Req() req: RequestAutenticada, @Body() dto: CriarItemAgoraDto) {
    return this.fornecedorService.criarItem(req.usuario.id, dto);
  }

  @Patch('itens/:id')
  atualizarItem(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarItemAgoraDto,
  ) {
    return this.fornecedorService.atualizarItem(req.usuario.id, id, dto);
  }

  @Delete('itens/:id')
  excluirItem(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.fornecedorService.excluirItem(req.usuario.id, id);
  }

  @Post('itens/:id/foto')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { fileSize: TAMANHO_MAXIMO_FOTO_AGORA, files: 1 },
    }),
  )
  salvarFotoItem(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() arquivo?: Express.Multer.File,
  ) {
    return this.fornecedorService.salvarFotoItem(req.usuario.id, id, arquivo?.buffer ?? Buffer.alloc(0));
  }

  // ---------------------------------------------------------------------------
  // Pedidos
  // ---------------------------------------------------------------------------

  @Get('pedidos')
  listarPedidos(
    @Req() req: RequestAutenticada,
    @Query('status') status?: StatusPedidoAgora,
  ) {
    return this.fornecedorService.listarPedidos(req.usuario.id, status);
  }

  @Post('pedidos/:id/aceitar')
  @HttpCode(HttpStatus.OK)
  aceitarPedido(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.fornecedorService.aceitarPedido(req.usuario.id, id);
  }

  @Post('pedidos/:id/recusar')
  @HttpCode(HttpStatus.OK)
  recusarPedido(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecusarPedidoAgoraDto,
  ) {
    return this.fornecedorService.recusarPedido(req.usuario.id, id, dto);
  }

  @Post('pedidos/:id/avancar')
  @HttpCode(HttpStatus.OK)
  avancarPedido(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.fornecedorService.avancarPedido(req.usuario.id, id);
  }

  @Post('pedidos/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelarPedido(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelarPedidoAgoraDto,
  ) {
    return this.fornecedorService.cancelarPedido(req.usuario.id, id, dto);
  }

  @Get('ofertas')
  listarMinhasOfertas(@Req() req: RequestAutenticada): Promise<OfertaAgoraResposta[]> {
    return this.ofertasService.listarOfertasDoFornecedor(req.usuario.id);
  }

  @Post('ofertas')
  criarOferta(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarOfertaAgoraDto,
  ): Promise<OfertaAgoraResposta> {
    return this.ofertasService.criarOferta(req.usuario.id, dto);
  }

  @Delete('ofertas/:id')
  @HttpCode(HttpStatus.OK)
  removerOferta(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ mensagem: string }> {
    return this.ofertasService.removerOferta(req.usuario.id, id);
  }
}
