import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const SELECT_REGISTRO = {
  id: true,
  acao: true,
  atorId: true,
  alvoTipo: true,
  alvoId: true,
  ip: true,
  detalhes: true,
  criadoEm: true,
} as const satisfies Prisma.RegistroAuditoriaSelect;

export type RegistroProjetado = Prisma.RegistroAuditoriaGetPayload<{ select: typeof SELECT_REGISTRO }>;

@Injectable()
export class AuditoriaRepository {
  constructor(private readonly prisma: PrismaService) {}

  listar(where: Prisma.RegistroAuditoriaWhereInput, skip: number, take: number): Promise<RegistroProjetado[]> {
    return this.prisma.registroAuditoria.findMany({
      where,
      select: SELECT_REGISTRO,
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
      skip,
      take,
    });
  }

  contar(where: Prisma.RegistroAuditoriaWhereInput): Promise<number> {
    return this.prisma.registroAuditoria.count({ where });
  }

  nomesDosAtores(ids: string[]): Promise<Array<{ id: string; nome: string }>> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.prisma.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } });
  }
}
