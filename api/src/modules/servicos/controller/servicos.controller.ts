import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PerfilUsuario, type Servico } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AtualizarServicoDto } from '../dto/atualizar-servico.dto';
import { CriarServicoDto } from '../dto/criar-servico.dto';
import { ServicosService } from '../service/servicos.service';

@Controller('servicos')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.FORNECEDOR)
export class ServicosController {
  constructor(private readonly servicos: ServicosService) {}

  @Post()
  criar(@Req() req: RequestAutenticada, @Body() dto: CriarServicoDto): Promise<Servico> {
    return this.servicos.criar(req.usuario.id, dto);
  }

  @Get('meus')
  listarMeus(@Req() req: RequestAutenticada): Promise<Servico[]> {
    return this.servicos.listarMeus(req.usuario.id);
  }

  @Patch(':id')
  atualizar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarServicoDto,
  ): Promise<Servico> {
    return this.servicos.atualizar(req.usuario.id, id, dto);
  }

  @Delete(':id')
  desativar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<Servico> {
    return this.servicos.desativar(req.usuario.id, id);
  }
}
