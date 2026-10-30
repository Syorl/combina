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
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { EnviarMensagemDto, FiltroMensagensDto } from '../dto/chat.dto';
import { ChatService, type MensagemPublica, type PaginaMensagens } from '../service/chat.service';
import { TicketsService } from '../service/tickets.service';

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
  enviar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarMensagemDto,
  ): Promise<MensagemPublica> {
    return this.chat.enviar(req.usuario.id, id, dto.texto);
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
