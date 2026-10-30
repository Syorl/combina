import { Injectable } from '@nestjs/common';
import { Prisma, StatusContratacao, type Evento } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class EventosRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.EventoUncheckedCreateInput): Promise<Evento> {
    return this.prisma.evento.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Evento | null> {
    return this.prisma.evento.findUnique({ where: { id } });
  }

  listarPorOrganizador(organizadorId: string, skip: number, take: number): Promise<Evento[]> {
    return this.prisma.evento.findMany({
      where: { organizadorId, publicado: true },
      orderBy: { data: 'asc' },
      skip,
      take,
    });
  }

  contarPorOrganizador(organizadorId: string): Promise<number> {
    return this.prisma.evento.count({
      where: { organizadorId, publicado: true },
    });
  }

  atualizar(id: string, dados: Prisma.EventoUncheckedUpdateInput): Promise<Evento> {
    return this.prisma.evento.update({
      where: { id },
      data: dados,
    });
  }

  async temContratacaoAtiva(eventoId: string): Promise<boolean> {
    const total = await this.prisma.contratacao.count({
      where: {
        eventoId,
        status: StatusContratacao.ATIVA,
      },
    });
    return total > 0;
  }
}
