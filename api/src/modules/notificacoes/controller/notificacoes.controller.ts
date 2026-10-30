import {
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
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { FiltroNotificacoesDto } from '../dto/filtro-notificacoes.dto';
import type { NotificacaoProjetada } from '../repository/notificacoes.repository';
import {
  NotificacoesService,
  type ContagemNotificacoesResposta,
} from '../service/notificacoes.service';

@Controller('notificacoes')
@UseGuards(JwtAuthGuard)
export class NotificacoesController {
  constructor(private readonly notificacoes: NotificacoesService) {}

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
