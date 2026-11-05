import { Controller, Get, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { AdminAtencaoService, type AtencaoAdminResultado } from '../service/admin-atencao.service';

@Controller('admin/atencao')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminAtencaoController {
  constructor(private readonly service: AdminAtencaoService) {}

  @Get()
  obterPainelAtencao(): Promise<AtencaoAdminResultado> {
    return this.service.obterPainelAtencao();
  }
}
