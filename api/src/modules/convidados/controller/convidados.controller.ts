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
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import {
  AtualizarConvidadoDto,
  CheckinDto,
  CriarConvidadoDto,
  EnviarRestricoesDto,
  ImportarConvidadosDto,
  MensagemConviteDto,
} from '../dto/convidados.dto';
import { ConvidadosService } from '../service/convidados.service';

/**
 * Lista de convidados do evento. Dono: tudo. Membro ativo da equipe: vê a lista (com contatos) e faz check-in.
 * Qualquer outra pessoa recebe 404 (o service valida o dono/equipe a partir do JWT).
 */
@Controller('eventos/:id')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class ConvidadosController {
  constructor(private readonly convidados: ConvidadosService) {}

  @Get('convidados')
  listar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.convidados.listar(req.usuario.id, id);
  }

  @Post('convidados')
  criar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CriarConvidadoDto) {
    return this.convidados.criar(req.usuario.id, id, dto);
  }

  @Post('convidados/importar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  importar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ImportarConvidadosDto) {
    return this.convidados.importar(req.usuario.id, id, dto.texto);
  }

  @Post('convidados/lembretes')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  lembretes(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.convidados.enviarLembretes(req.usuario.id, id);
  }

  @Get('convidados/restricoes')
  restricoes(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string) {
    return this.convidados.restricoes(req.usuario.id, id);
  }

  @Post('convidados/restricoes/enviar')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  enviarRestricoes(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: EnviarRestricoesDto) {
    return this.convidados.enviarRestricoes(req.usuario.id, id, dto.solicitacaoId);
  }

  @Put('convite')
  mensagem(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: MensagemConviteDto) {
    return this.convidados.definirMensagem(req.usuario.id, id, dto.mensagem);
  }

  @Patch('convidados/:convidadoId')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('convidadoId', ParseUUIDPipe) convidadoId: string,
    @Body() dto: AtualizarConvidadoDto,
  ) {
    return this.convidados.atualizar(req.usuario.id, id, convidadoId, dto);
  }

  @Delete('convidados/:convidadoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('convidadoId', ParseUUIDPipe) convidadoId: string,
  ): Promise<void> {
    return this.convidados.remover(req.usuario.id, id, convidadoId);
  }

  @Post('convidados/:convidadoId/link')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  link(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('convidadoId', ParseUUIDPipe) convidadoId: string,
  ) {
    return this.convidados.gerarLink(req.usuario.id, id, convidadoId);
  }

  @Post('checkin')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  checkin(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CheckinDto) {
    return this.convidados.checkin(req.usuario.id, id, dto);
  }

  @Delete('checkin/:convidadoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  desfazerCheckin(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('convidadoId', ParseUUIDPipe) convidadoId: string,
  ): Promise<void> {
    return this.convidados.desfazerCheckin(req.usuario.id, id, convidadoId);
  }
}
