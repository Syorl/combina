import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroContratacoesAdminDto } from '../dto/filtro-contratacoes-admin.dto';
import {
  AdminContratacoesService,
  type ItemContratacaoAdmin,
} from '../service/admin-contratacoes.service';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';

@Controller('admin/contratacoes')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminContratacoesController {
  constructor(private readonly service: AdminContratacoesService) {}

  @Get()
  listarContratacoes(
    @Query() filtro: FiltroContratacoesAdminDto,
  ): Promise<RespostaPaginada<ItemContratacaoAdmin>> {
    return this.service.listarContratacoes(filtro);
  }
}
