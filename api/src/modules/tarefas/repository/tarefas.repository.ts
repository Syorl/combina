import { Injectable } from '@nestjs/common';
import { Prisma, StatusTarefa } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const SELECAO_TAREFA = {
  id: true,
  eventoId: true,
  titulo: true,
  descricao: true,
  prazo: true,
  responsavel: true,
  responsavelId: true,
  responsavelUsuario: { select: { nome: true } },
  status: true,
  ordem: true,
  criadoEm: true,
  atualizadoEm: true,
} as const satisfies Prisma.TarefaSelect;

export type TarefaProjetada = Prisma.TarefaGetPayload<{
  select: typeof SELECAO_TAREFA;
}>;

@Injectable()
export class TarefasRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: {
    eventoId: string;
    titulo: string;
    descricao?: string;
    prazo?: Date;
    responsavel?: string;
    responsavelId?: string;
    status?: StatusTarefa;
    ordem?: number;
  }): Promise<TarefaProjetada> {
    return this.prisma.tarefa.create({
      data: dados,
      select: SELECAO_TAREFA,
    });
  }

  buscarPorId(id: string): Promise<TarefaProjetada | null> {
    return this.prisma.tarefa.findUnique({
      where: { id },
      select: SELECAO_TAREFA,
    });
  }

  listar(eventoId: string, status?: StatusTarefa): Promise<TarefaProjetada[]> {
    return this.prisma.tarefa.findMany({
      where: {
        eventoId,
        ...(status ? { status } : {}),
      },
      select: SELECAO_TAREFA,
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  atualizar(id: string, dados: Prisma.TarefaUpdateInput): Promise<TarefaProjetada> {
    return this.prisma.tarefa.update({
      where: { id },
      data: dados,
      select: SELECAO_TAREFA,
    });
  }

  async excluir(id: string): Promise<{ id: string }> {
    await this.prisma.tarefa.delete({
      where: { id },
    });
    return { id };
  }
}
