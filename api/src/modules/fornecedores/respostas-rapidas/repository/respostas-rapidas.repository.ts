import { Injectable } from '@nestjs/common';
import type { RespostaRapida } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

@Injectable()
export class RespostasRapidasRepository {
  constructor(private readonly prisma: PrismaService) {}

  async contarPorFornecedor(perfilFornecedorId: string): Promise<number> {
    return this.prisma.respostaRapida.count({
      where: { perfilFornecedorId },
    });
  }

  async listarPorFornecedor(perfilFornecedorId: string): Promise<RespostaRapida[]> {
    return this.prisma.respostaRapida.findMany({
      where: { perfilFornecedorId },
      orderBy: { criadoEm: 'asc' },
    });
  }

  async buscarPorId(id: string): Promise<RespostaRapida | null> {
    return this.prisma.respostaRapida.findUnique({
      where: { id },
    });
  }

  async criar(
    perfilFornecedorId: string,
    dados: { titulo: string; texto: string },
  ): Promise<RespostaRapida> {
    return this.prisma.respostaRapida.create({
      data: {
        perfilFornecedorId,
        titulo: dados.titulo.trim(),
        texto: dados.texto.trim(),
      },
    });
  }

  async atualizar(
    id: string,
    dados: { titulo?: string; texto?: string },
  ): Promise<RespostaRapida> {
    return this.prisma.respostaRapida.update({
      where: { id },
      data: {
        ...(dados.titulo !== undefined ? { titulo: dados.titulo.trim() } : {}),
        ...(dados.texto !== undefined ? { texto: dados.texto.trim() } : {}),
      },
    });
  }

  async deletar(id: string): Promise<void> {
    await this.prisma.respostaRapida.delete({
      where: { id },
    });
  }
}
