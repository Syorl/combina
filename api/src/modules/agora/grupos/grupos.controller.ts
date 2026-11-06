import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarDivisaoDto } from './dto/atualizar-divisao.dto';
import { CriarGrupoDto } from './dto/criar-grupo.dto';
import { GruposService } from './grupos.service';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller('agora/grupos')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ORGANIZADOR)
export class GruposController {
  constructor(private readonly gruposService: GruposService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async criar(
    @Request() req: RequestComUsuario,
    @Body() dto: CriarGrupoDto,
  ) {
    return this.gruposService.criarGrupo(req.usuario.id, dto);
  }

  @Get(':id')
  async obter(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.gruposService.obterGrupoOrganizador(req.usuario.id, id);
  }

  @Patch(':id/divisao')
  async atualizarDivisao(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarDivisaoDto,
  ) {
    return this.gruposService.atualizarDivisao(req.usuario.id, id, dto);
  }

  @Get(':id/resumo-reembolso')
  async obterResumoReembolso(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.gruposService.obterResumoReembolso(req.usuario.id, id);
  }
}
