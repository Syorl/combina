import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarNotaMoodboardDto, ReordenarMoodboardDto, SalvarFotoMoodboardDto } from '../dto/moodboard.dto';
import { MoodboardService } from '../service/moodboard.service';

@Controller()
@UseGuards(JwtAuthGuard, PerfisGuard)
export class MoodboardController {
  constructor(private readonly moodboard: MoodboardService) {}

  /** Fotos já salvas nos moodboards do organizador (opcionalmente só de uma loja). */
  @Get('moodboard/salvas')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  salvas(@Req() req: RequestAutenticada, @Query('fornecedorId', new ParseUUIDPipe({ optional: true })) fornecedorId?: string) {
    return this.moodboard.salvas(req.usuario.id, fornecedorId);
  }

  /** Organizador dono e equipe ativa do evento (leitura). */
  @Get('eventos/:eventoId/moodboard')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  ver(@Req() req: RequestAutenticada, @Param('eventoId', ParseUUIDPipe) eventoId: string) {
    return this.moodboard.ver(req.usuario.id, eventoId);
  }

  @Post('eventos/:eventoId/moodboard')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  salvar(@Req() req: RequestAutenticada, @Param('eventoId', ParseUUIDPipe) eventoId: string, @Body() dto: SalvarFotoMoodboardDto) {
    return this.moodboard.salvar(req.usuario.id, eventoId, dto.fotoId);
  }

  @Put('eventos/:eventoId/moodboard/ordem')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  reordenar(@Req() req: RequestAutenticada, @Param('eventoId', ParseUUIDPipe) eventoId: string, @Body() dto: ReordenarMoodboardDto) {
    return this.moodboard.reordenar(req.usuario.id, eventoId, dto.itens);
  }

  @Patch('eventos/:eventoId/moodboard/:itemId')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: AtualizarNotaMoodboardDto,
  ) {
    return this.moodboard.atualizarNota(req.usuario.id, eventoId, itemId, dto.nota);
  }

  @Delete('eventos/:eventoId/moodboard/:itemId')
  @Perfis(PerfilUsuario.ORGANIZADOR)
  remover(@Req() req: RequestAutenticada, @Param('eventoId', ParseUUIDPipe) eventoId: string, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.moodboard.remover(req.usuario.id, eventoId, itemId);
  }

  /** Moodboard anexado a uma solicitação: só as duas partes (o fornecedor dela e o organizador). */
  @Get('solicitacoes/:id/moodboard')
  @Perfis(PerfilUsuario.ORGANIZADOR, PerfilUsuario.FORNECEDOR)
  pelaSolicitacao(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.moodboard.verPelaSolicitacao(req.usuario.id, id);
  }
}
