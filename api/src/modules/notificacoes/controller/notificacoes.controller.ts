import {
  Body,
  Controller,
  Delete,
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
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { CriarInscricaoPushDto } from '../dto/criar-inscricao-push.dto';
import { FiltroNotificacoesDto } from '../dto/filtro-notificacoes.dto';
import { RemoverInscricaoPushDto } from '../dto/remover-inscricao-push.dto';
import type { NotificacaoProjetada } from '../repository/notificacoes.repository';
import {
  NotificacoesService,
  type ContagemNotificacoesResposta,
} from '../service/notificacoes.service';
import { PushService } from '../service/push.service';

@Controller('notificacoes')
@UseGuards(JwtAuthGuard)
export class NotificacoesController {
  constructor(
    private readonly notificacoes: NotificacoesService,
    private readonly pushService: PushService,
  ) {}

  @Get('push/chave-publica')
  obterChavePublicaPush(): { chavePublica: string | null } {
    return { chavePublica: this.pushService.obterChavePublica() };
  }

  @Post('push/inscricao')
  async inscreverPush(
    @Req() req: RequestAutenticada,
    @Body() dto: CriarInscricaoPushDto,
  ) {
    return this.pushService.inscrever(req.usuario.id, dto);
  }

  @Delete('push/inscricao')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removerInscricaoPush(
    @Req() req: RequestAutenticada,
    @Body() body?: RemoverInscricaoPushDto,
    @Query('endpoint') endpointQuery?: string,
  ): Promise<void> {
    const endpoint = body?.endpoint || endpointQuery;
    await this.pushService.removerInscricao(req.usuario.id, endpoint);
  }

  @Get('contagem')
  obterContagem(@Req() req: RequestAutenticada): Promise<ContagemNotificacoesResposta> {
    return this.notificacoes.obterContagem(req.usuario.id);
  }

  @Get()
  listar(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroNotificacoesDto,
  ): Promise<RespostaPaginada<NotificacaoProjetada>> {
    return this.notificacoes.listar(req.usuario.id, filtro);
  }

  @Post('lidas')
  @HttpCode(HttpStatus.NO_CONTENT)
  marcarTodasComoLidas(@Req() req: RequestAutenticada): Promise<void> {
    return this.notificacoes.marcarTodasComoLidas(req.usuario.id);
  }

  @Post(':id/lida')
  @HttpCode(HttpStatus.NO_CONTENT)
  marcarComoLida(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.notificacoes.marcarComoLida(req.usuario.id, id);
  }
}
