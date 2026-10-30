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
import { AtualizarItemCronogramaDto } from '../dto/atualizar-item-cronograma.dto';
import { CriarItemCronogramaDto } from '../dto/criar-item-cronograma.dto';
import {
  AgendaService,
  ItemCronogramaVisualizacao,
} from '../service/agenda.service';

@Controller('eventos/:eventoId/cronograma')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class AgendaController {
  constructor(private readonly agendaService: AgendaService) {}

  @Post()
  criar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Body() dto: CriarItemCronogramaDto,
  ): Promise<ItemCronogramaVisualizacao> {
    return this.agendaService.criar(req.usuario.id, eventoId, dto);
  }

  @Get()
  listar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
  ): Promise<ItemCronogramaVisualizacao[]> {
    return this.agendaService.listar(req.usuario.id, eventoId);
  }

  @Patch(':itemId')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: AtualizarItemCronogramaDto,
  ): Promise<ItemCronogramaVisualizacao> {
    return this.agendaService.atualizar(
      req.usuario.id,
      eventoId,
      itemId,
      dto,
    );
  }

  @Delete(':itemId')
  @HttpCode(HttpStatus.OK)
  excluir(
    @Req() req: RequestAutenticada,
    @Param('eventoId', ParseUUIDPipe) eventoId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ): Promise<{ id: string }> {
    return this.agendaService.excluir(req.usuario.id, eventoId, itemId);
  }
}
