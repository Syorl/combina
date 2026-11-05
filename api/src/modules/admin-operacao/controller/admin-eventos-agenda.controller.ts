import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PerfilUsuario } from '../../../generated/prisma/client';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroAgendaAdminDto } from '../dto/filtro-agenda-admin.dto';
import {
  AdminContratacoesService,
  type AgendaEventosAdminResultado,
} from '../service/admin-contratacoes.service';

@Controller('admin/eventos/agenda')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AdminEventosAgendaController {
  constructor(private readonly contratacoesService: AdminContratacoesService) {}

  @Get()
  obterAgenda(@Query() filtro: FiltroAgendaAdminDto): Promise<AgendaEventosAdminResultado> {
    return this.contratacoesService.obterAgendaEventos(filtro);
  }
}
