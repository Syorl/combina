import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { ChamadosService } from './chamados.service';
import { CriarChamadoDto } from './dto/criar-chamado.dto';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller('agora/chamados')
export class ChamadosController {
  constructor(private readonly chamadosService: ChamadosService) {}

  @Post()
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  @HttpCode(HttpStatus.CREATED)
  async criar(
    @Request() req: RequestComUsuario,
    @Body() dto: CriarChamadoDto,
  ) {
    return this.chamadosService.criarChamado(req.usuario.id, dto);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async obter(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.chamadosService.buscarChamadoPorId(req.usuario.id, id);
  }

  @Post(':id/cancelar')
  @UseGuards(JwtAuthGuard, PerfisGuard)
  @Perfis(PerfilUsuario.ORGANIZADOR)
  @HttpCode(HttpStatus.OK)
  async cancelar(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.chamadosService.cancelarChamado(req.usuario.id, id);
  }
}
