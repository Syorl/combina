import {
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
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { ListarConversasDto } from '../dto/listar-conversas.dto';
import type { PaginaConversas } from '../repository/conversas.repository';
import { ConversasService } from '../service/conversas.service';

@Controller('conversas')
@UseGuards(JwtAuthGuard)
export class ConversasController {
  constructor(private readonly conversasService: ConversasService) {}

  @Get()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  listar(
    @Req() req: RequestAutenticada,
    @Query() dto: ListarConversasDto,
  ): Promise<PaginaConversas> {
    return this.conversasService.listar(req.usuario.id, dto);
  }

  @Get('nao-lidas')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  obterTotalNaoLidas(@Req() req: RequestAutenticada): Promise<{ total: number }> {
    return this.conversasService.obterTotalNaoLidas(req.usuario.id);
  }

  @Post(':solicitacaoId/lida')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  marcarComoLida(
    @Req() req: RequestAutenticada,
    @Param('solicitacaoId', ParseUUIDPipe) solicitacaoId: string,
  ): Promise<{ ok: true }> {
    return this.conversasService.marcarComoLida(req.usuario.id, solicitacaoId);
  }

  @Post(':solicitacaoId/arquivar')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  arquivar(
    @Req() req: RequestAutenticada,
    @Param('solicitacaoId', ParseUUIDPipe) solicitacaoId: string,
  ): Promise<{ ok: true; arquivada: true }> {
    return this.conversasService.arquivar(req.usuario.id, solicitacaoId);
  }

  @Delete(':solicitacaoId/arquivar')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  desarquivar(
    @Req() req: RequestAutenticada,
    @Param('solicitacaoId', ParseUUIDPipe) solicitacaoId: string,
  ): Promise<{ ok: true; arquivada: false }> {
    return this.conversasService.desarquivar(req.usuario.id, solicitacaoId);
  }
}
