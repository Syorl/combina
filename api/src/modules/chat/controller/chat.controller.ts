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
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { TipoAnexoMensagem } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { EnviarMensagemDto, FiltroMensagensDto } from '../dto/chat.dto';
import { ChatService, type MensagemPublica, type PaginaMensagens } from '../service/chat.service';
import { TicketsService } from '../service/tickets.service';
import { ChatUploadInterceptor } from './chat-upload.interceptor';

@Controller()
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly tickets: TicketsService,
  ) {}

  @Get('solicitacoes/:id/mensagens')
  listar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() filtro: FiltroMensagensDto,
  ): Promise<PaginaMensagens> {
    return this.chat.listar(req.usuario.id, id, filtro.antes, filtro.limite);
  }

  @Post('solicitacoes/:id/mensagens')
  @UseInterceptors(ChatUploadInterceptor)
  enviar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarMensagemDto,
    @UploadedFiles() arquivos?: Express.Multer.File[],
  ): Promise<MensagemPublica> {
    const arquivosRecebidos = arquivos ?? (req.files as Express.Multer.File[] | undefined);
    return this.chat.enviar(req.usuario.id, id, dto.texto, arquivosRecebidos);
  }

  @Get('solicitacoes/:id/anexos/:anexoId')
  async servirAnexo(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('anexoId', ParseUUIDPipe) anexoId: string,
    @Res() res: Response,
  ): Promise<void> {
    const anexo = await this.chat.obterAnexo(req.usuario.id, id, anexoId, false);
    res.setHeader('Content-Type', anexo.mimeType);
    res.setHeader('Content-Length', String(anexo.tamanho));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    if (anexo.tipo === TipoAnexoMensagem.PDF) {
      res.setHeader('Content-Disposition', disposicao('attachment', anexo.nomeDownload));
    } else {
      res.setHeader('Content-Disposition', disposicao('inline', anexo.nomeDownload));
    }

    anexo.fluxo.on('error', () => res.destroy());
    anexo.fluxo.pipe(res);
  }

  @Get('solicitacoes/:id/anexos/:anexoId/miniatura')
  async servirMiniatura(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('anexoId', ParseUUIDPipe) anexoId: string,
    @Res() res: Response,
  ): Promise<void> {
    const miniatura = await this.chat.obterAnexo(req.usuario.id, id, anexoId, true);
    res.setHeader('Content-Type', miniatura.mimeType);
    res.setHeader('Content-Length', String(miniatura.tamanho));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    miniatura.fluxo.on('error', () => res.destroy());
    miniatura.fluxo.pipe(res);
  }

  @Post('solicitacoes/:id/mensagens/lidas')
  @HttpCode(HttpStatus.NO_CONTENT)
  marcarLidas(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.chat.marcarLidas(req.usuario.id, id);
  }

  /** Ticket de 60 s e uso único para abrir o WebSocket sem expor o JWT ao navegador. */
  @Post('chat/ticket')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async emitirTicket(@Req() req: RequestAutenticada): Promise<{ ticket: string; expiraEm: Date }> {
    return this.tickets.emitir(req.usuario.id);
  }
}

/** Nome em ASCII para clientes antigos e o original em UTF-8 (RFC 6266), sem quebrar o cabeçalho com acentos/CJK. */
function disposicao(tipo: 'attachment' | 'inline', nome: string): string {
  const ascii = nome.normalize('NFD').replace(/[^\x20-\x7E]/g, '_');
  return `${tipo}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`;
}
