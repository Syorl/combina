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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import {
  JwtAuthGuard,
  type RequestAutenticada,
} from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarTarefaDto } from '../dto/atualizar-tarefa.dto';
import { CriarTarefaDto } from '../dto/criar-tarefa.dto';
import { FiltroTarefasDto } from '../dto/filtro-tarefas.dto';
import { TarefaProjetada } from '../repository/tarefas.repository';
import { TarefasService } from '../service/tarefas.service';

@Controller('eventos/:eventoId/tarefas')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class TarefasController {
  constructor(private readonly tarefasService: TarefasService) {}

  @Post()
  criar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Body() dto: CriarTarefaDto,
  ): Promise<TarefaProjetada> {
    return this.tarefasService.criar(req.usuario.id, eventoId, dto);
  }

  @Get()
  listar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Query() filtro: FiltroTarefasDto,
  ): Promise<TarefaProjetada[]> {
    return this.tarefasService.listar(req.usuario.id, eventoId, filtro);
  }

  @Patch(':tarefaId')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('tarefaId', ParseUUIDPipe) tarefaId: string,
    @Body() dto: AtualizarTarefaDto,
  ): Promise<TarefaProjetada> {
    return this.tarefasService.atualizar(
      req.usuario.id,
      eventoId,
      tarefaId,
      dto,
    );
  }

  @Delete(':tarefaId')
  @HttpCode(HttpStatus.OK)
  excluir(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('tarefaId', ParseUUIDPipe) tarefaId: string,
  ): Promise<{ id: string }> {
    return this.tarefasService.excluir(req.usuario.id, eventoId, tarefaId);
  }
}
