import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard, type RequestAutenticada } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroRelatorioDto } from '../dto/filtro-relatorio.dto';
import { AdminRelatoriosService } from '../service/admin-relatorios.service';

@Controller('admin/relatorios')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminRelatoriosController {
  constructor(private readonly service: AdminRelatoriosService) {}

  @Get('contratacoes.csv')
  async exportarContratacoes(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroRelatorioDto,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, nomeArquivo } = await this.service.exportarCsv('contratacoes', filtro.periodo, req.usuario.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.send(csv);
  }

  @Get('financeiro.csv')
  async exportarFinanceiro(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroRelatorioDto,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, nomeArquivo } = await this.service.exportarCsv('financeiro', filtro.periodo, req.usuario.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.send(csv);
  }

  @Get('usuarios.csv')
  async exportarUsuarios(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroRelatorioDto,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, nomeArquivo } = await this.service.exportarCsv('usuarios', filtro.periodo, req.usuario.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.send(csv);
  }

  @Get('fornecedores.csv')
  async exportarFornecedores(
    @Req() req: RequestAutenticada,
    @Query() filtro: FiltroRelatorioDto,
    @Res() res: Response,
  ): Promise<void> {
    const { csv, nomeArquivo } = await this.service.exportarCsv('fornecedores', filtro.periodo, req.usuario.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
    res.send(csv);
  }
}
