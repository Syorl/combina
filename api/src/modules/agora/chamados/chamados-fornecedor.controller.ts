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
import { ResponderChamadoDto } from './dto/responder-chamado.dto';

interface RequestComUsuario {
  usuario: {
    id: string;
    email: string;
    perfil: PerfilUsuario;
  };
}

@Controller('agora/fornecedor/chamados')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class ChamadosFornecedorController {
  constructor(private readonly chamadosService: ChamadosService) {}

  @Get()
  async listar(@Request() req: RequestComUsuario) {
    return this.chamadosService.listarChamadosFornecedor(req.usuario.id);
  }

  @Post(':id/responder')
  @HttpCode(HttpStatus.OK)
  async responder(
    @Request() req: RequestComUsuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResponderChamadoDto,
  ) {
    return this.chamadosService.responderChamado(req.usuario.id, id, dto.valor);
  }
}
