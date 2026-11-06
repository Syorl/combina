import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import type { ModeloProposta } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

@Injectable()
export class ModelosPropostaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async contarPorFornecedor(perfilFornecedorId: string): Promise<number> {
    return this.prisma.modeloProposta.count({
      where: { perfilFornecedorId },
    });
  }

  async listarPorFornecedor(perfilFornecedorId: string): Promise<ModeloProposta[]> {
    return this.prisma.modeloProposta.findMany({
      where: { perfilFornecedorId },
      orderBy: { criadoEm: 'asc' },
    });
  }

  async buscarPorId(id: string): Promise<ModeloProposta | null> {
    return this.prisma.modeloProposta.findUnique({
      where: { id },
    });
  }

  async criar(
    perfilFornecedorId: string,
    dados: {
      nome: string;
      itensInclusos: string;
      valorBase: number;
      percentualSinal: number;
      validadeDias: number;
      observacoes?: string;
    },
  ): Promise<ModeloProposta> {
    return this.prisma.modeloProposta.create({
      data: {
        perfilFornecedorId,
        nome: dados.nome.trim(),
        itensInclusos: dados.itensInclusos.trim(),
        valorBase: new Prisma.Decimal(dados.valorBase),
        percentualSinal: dados.percentualSinal,
        validadeDias: dados.validadeDias,
        observacoes: dados.observacoes?.trim() || null,
      },
    });
  }

  async atualizar(
    id: string,
    dados: {
      nome?: string;
      itensInclusos?: string;
      valorBase?: number;
      percentualSinal?: number;
      validadeDias?: number;
      observacoes?: string;
    },
  ): Promise<ModeloProposta> {
    return this.prisma.modeloProposta.update({
      where: { id },
      data: {
        ...(dados.nome !== undefined ? { nome: dados.nome.trim() } : {}),
        ...(dados.itensInclusos !== undefined ? { itensInclusos: dados.itensInclusos.trim() } : {}),
        ...(dados.valorBase !== undefined ? { valorBase: new Prisma.Decimal(dados.valorBase) } : {}),
        ...(dados.percentualSinal !== undefined ? { percentualSinal: dados.percentualSinal } : {}),
        ...(dados.validadeDias !== undefined ? { validadeDias: dados.validadeDias } : {}),
        ...(dados.observacoes !== undefined ? { observacoes: dados.observacoes?.trim() || null } : {}),
      },
    });
  }

  async deletar(id: string): Promise<void> {
    await this.prisma.modeloProposta.delete({
      where: { id },
    });
  }
}
