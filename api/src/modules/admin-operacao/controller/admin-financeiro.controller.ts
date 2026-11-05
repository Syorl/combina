import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroPeriodoDto } from '../dto/filtro-periodo.dto';
import { FiltroMovimentosDto } from '../dto/filtro-movimentos.dto';
import {
  AdminFinanceiroService,
  type ItemMovimentoFinanceiro,
  type ResumoFinanceiroAdminResultado,
} from '../service/admin-financeiro.service';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';

@Controller('admin/financeiro')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminFinanceiroController {
  constructor(private readonly service: AdminFinanceiroService) {}

  @Get('resumo')
  obterResumo(@Query() filtro: FiltroPeriodoDto): Promise<ResumoFinanceiroAdminResultado> {
    return this.service.obterResumoFinanceiro(filtro.periodo);
  }

  @Get('movimentos')
  listarMovimentos(@Query() filtro: FiltroMovimentosDto): Promise<RespostaPaginada<ItemMovimentoFinanceiro>> {
    return this.service.listarMovimentos(filtro);
  }
}
