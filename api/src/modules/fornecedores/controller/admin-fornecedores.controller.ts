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
import { PerfilUsuario, type PerfilFornecedor } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { DecisaoStatusDto } from '../dto/decisao-status.dto';
import { FiltroAdminFornecedoresDto } from '../dto/filtro-admin-fornecedores.dto';
import { FornecedoresService } from '../service/fornecedores.service';
import { AdminFichaService } from '../../admin/service/admin-ficha.service';
import { AdminQualidadeService } from '../../admin/service/admin-qualidade.service';
import { FiltroQualidadeDto } from '../../admin/dto/admin-qualidade.dto';

@Controller('admin/fornecedores')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminFornecedoresController {
  constructor(
    private readonly fornecedores: FornecedoresService,
    private readonly fichaService: AdminFichaService,
    private readonly qualidadeService: AdminQualidadeService,
  ) {}

  @Get('qualidade')
  obterQualidade(@Query() filtro: FiltroQualidadeDto) {
    return this.qualidadeService.obterQualidade(filtro);
  }

  @Get()
  listar(@Query() filtro: FiltroAdminFornecedoresDto): Promise<RespostaPaginada<PerfilFornecedor>> {
    return this.fornecedores.listarAdmin(filtro);
  }

  @Get(':id/ficha')
  obterFicha(@Param('id', ParseUUIDPipe) id: string) {
    return this.fichaService.obterFichaFornecedor(id);
  }

  @Post(':id/aprovar')
  @HttpCode(HttpStatus.OK)
  aprovar(@Req() req: RequestAutenticada, @Param('id', ParseUUIDPipe) id: string): Promise<PerfilFornecedor> {
    return this.fornecedores.aprovar(id, req.usuario.id);
  }

  @Post(':id/rejeitar')
  @HttpCode(HttpStatus.OK)
  rejeitar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisaoStatusDto,
  ): Promise<PerfilFornecedor> {
    return this.fornecedores.rejeitar(id, dto.motivo, req.usuario.id);
  }

  @Post(':id/suspender')
  @HttpCode(HttpStatus.OK)
  suspender(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisaoStatusDto,
  ): Promise<PerfilFornecedor> {
    return this.fornecedores.suspender(id, dto.motivo, req.usuario.id);
  }

  @Post(':id/verificar')
  @HttpCode(HttpStatus.OK)
  verificar(
    @Req() req: RequestAutenticada,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PerfilFornecedor> {
    return this.fornecedores.verificar(id, req.usuario.id);
  }
}
