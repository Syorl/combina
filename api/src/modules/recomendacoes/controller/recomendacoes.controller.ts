import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroComplementosAgoraDto } from '../dto/filtro-recomendacoes-agora.dto';
import { RecomendacoesService } from '../service/recomendacoes.service';

@Controller('recomendacoes')
export class RecomendacoesController {
  constructor(private readonly service: RecomendacoesService) {}

  @Get('quem-contratou/:fornecedorId')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  quemContratouTambemContratou(
    @Param('fornecedorId', ParseUUIDPipe) fornecedorId: string,
  ) {
    return this.service.quemContratouTambemContratou(fornecedorId);
  }

  /** Só o dono do evento ou membro ativo da equipe (o resultado revela o que o evento já contratou). */
  @Get('evento/:eventoId')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR, PerfilUsuario.ADMIN)
  recomendarParaEvento(
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Req() req: RequestAutenticada,
  ) {
    return this.service.recomendarParaEvento(eventoId, req.usuario);
  }

  @Get('agora/complementos')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  recomendarComplementosAgora(@Query() filtro: FiltroComplementosAgoraDto) {
    return this.service.recomendarComplementosAgora(filtro);
  }

  @Get('organizador/peca-de-novo')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR, PerfilUsuario.ADMIN)
  obterPecaDeNovo(@Req() req: RequestAutenticada) {
    return this.service.obterPecaDeNovo(req.usuario.id);
  }

  @Get('organizador/favoritos-perto')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR, PerfilUsuario.ADMIN)
  obterFavoritosPerto(@Req() req: RequestAutenticada) {
    return this.service.obterFavoritosPerto(req.usuario.id);
  }
}
