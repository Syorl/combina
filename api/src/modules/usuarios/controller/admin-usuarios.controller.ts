import {
  Body,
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
import { PerfilUsuario } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { BloquearUsuarioDto, FiltroUsuariosDto } from '../dto/admin-usuarios.dto';
import { AdminUsuariosService, type UsuarioAdmin } from '../service/admin-usuarios.service';
import { AdminFichaService } from '../../admin/service/admin-ficha.service';

@Controller('admin/usuarios')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminUsuariosController {
  constructor(
    private readonly usuarios: AdminUsuariosService,
    private readonly fichaService: AdminFichaService,
  ) {}

  @Get()
  listar(@Query() filtro: FiltroUsuariosDto): Promise<RespostaPaginada<UsuarioAdmin>> {
    return this.usuarios.listar(filtro);
  }

  @Get(':id/ficha')
  obterFicha(@Param('id', ParseUUIDPipe) id: string) {
    return this.fichaService.obterFichaUsuario(id);
  }

  @Post(':id/encerrar-sessoes')
  @HttpCode(HttpStatus.OK)
  encerrarSessoes(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.fichaService.encerrarSessoesUsuario(id, req.usuario.id);
  }

  @Post(':id/bloquear')
  @HttpCode(HttpStatus.OK)
  bloquear(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BloquearUsuarioDto,
  ): Promise<UsuarioAdmin> {
    return this.usuarios.bloquear(req.usuario.id, id, dto.motivo);
  }

  @Post(':id/desbloquear')
  @HttpCode(HttpStatus.OK)
  desbloquear(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<UsuarioAdmin> {
    return this.usuarios.desbloquear(req.usuario.id, id);
  }
}
