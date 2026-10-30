import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PerfilUsuario, Prisma } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { JwtAuthGuard } from '../../../shared/guards/jwt-auth.guard';
import { Perfis } from '../../../shared/guards/perfis.decorator';
import { PerfisGuard } from '../../../shared/guards/perfis.guard';
import { FiltroAuditoriaDto } from '../dto/filtro-auditoria.dto';
import { AuditoriaRepository, type RegistroProjetado } from '../repository/auditoria.repository';

type RegistroComAtor = RegistroProjetado & { atorNome: string | null };

@Controller('admin/auditoria')
@UseGuards(JwtAuthGuard, PerfisGuard)
@Perfis(PerfilUsuario.ADMIN)
export class AuditoriaController {
  constructor(private readonly repo: AuditoriaRepository) {}

  @Get()
  async listar(@Query() filtro: FiltroAuditoriaDto): Promise<RespostaPaginada<RegistroComAtor>> {
    const de = filtro.de ? new Date(filtro.de) : undefined;
    const ate = filtro.ate ? new Date(filtro.ate) : undefined;
    if (de && ate && de > ate) throw new BadRequestException('O início do período não pode ser depois do fim');

    const where: Prisma.RegistroAuditoriaWhereInput = {
      ...(filtro.acao && { acao: filtro.acao }),
      ...(filtro.atorId && { atorId: filtro.atorId }),
      ...((de || ate) && { criadoEm: { ...(de && { gte: de }), ...(ate && { lte: ate }) } }),
    };
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;

    const [registros, total] = await Promise.all([
      this.repo.listar(where, (pagina - 1) * porPagina, porPagina),
      this.repo.contar(where),
    ]);
    const nomes = new Map(
      (await this.repo.nomesDosAtores([...new Set(registros.flatMap((r) => (r.atorId ? [r.atorId] : [])))])).map((u) => [u.id, u.nome]),
    );

    return {
      dados: registros.map((r) => ({ ...r, atorNome: r.atorId ? (nomes.get(r.atorId) ?? null) : null })),
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }
}
