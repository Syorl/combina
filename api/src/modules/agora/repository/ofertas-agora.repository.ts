import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { OfertaAgora, PerfilFornecedor, Bairro, ItemAgora } from '../../../generated/prisma/client';

export type OfertaComRelacoes = OfertaAgora & {
  perfilFornecedor: PerfilFornecedor & {
    bairro?: Bairro | null;
    disponibilidadeAgora?: {
      aberto: boolean;
      abertoAte: Date | null;
      raioKm: number;
    } | null;
  };
  itemAgora?: ItemAgora | null;
};

@Injectable()
export class OfertasAgoraRepository {
  constructor(private readonly prisma: PrismaService) {}

  async obterPerfilFornecedorPorUsuarioId(usuarioId: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });
  }

  async contarOfertasAtivas(perfilFornecedorId: string, agora: Date): Promise<number> {
    return this.prisma.ofertaAgora.count({
      where: {
        perfilFornecedorId,
        ativa: true,
        validaAte: { gt: agora },
      },
    });
  }

  async criarOferta(dados: {
    perfilFornecedorId: string;
    itemAgoraId?: string;
    titulo: string;
    descricao: string;
    precoPromocional?: number;
    descontoPercentual?: number;
    minimoPessoas?: number;
    validaAte: Date;
  }): Promise<OfertaAgora & { itemAgora: ItemAgora | null }> {
    return this.prisma.ofertaAgora.create({
      data: {
        perfilFornecedorId: dados.perfilFornecedorId,
        itemAgoraId: dados.itemAgoraId ?? null,
        titulo: dados.titulo,
        descricao: dados.descricao,
        precoPromocional: dados.precoPromocional !== undefined ? dados.precoPromocional : null,
        descontoPercentual: dados.descontoPercentual ?? null,
        minimoPessoas: dados.minimoPessoas ?? null,
        validaAte: dados.validaAte,
        ativa: true,
      },
      include: {
        itemAgora: true,
      },
    });
  }

  async listarOfertasDoFornecedor(perfilFornecedorId: string): Promise<(OfertaAgora & { itemAgora: ItemAgora | null })[]> {
    return this.prisma.ofertaAgora.findMany({
      where: { perfilFornecedorId },
      include: { itemAgora: true },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async buscarOfertaPorId(id: string): Promise<OfertaAgora | null> {
    return this.prisma.ofertaAgora.findUnique({
      where: { id },
    });
  }

  async desativarOuRemoverOferta(id: string): Promise<void> {
    await this.prisma.ofertaAgora.update({
      where: { id },
      data: { ativa: false },
    });
  }

  async buscarBairroPorId(bairroId: string): Promise<Bairro | null> {
    return this.prisma.bairro.findUnique({
      where: { id: bairroId },
    });
  }

  async listarOfertasAtivas(agora: Date): Promise<OfertaComRelacoes[]> {
    return this.prisma.ofertaAgora.findMany({
      where: {
        ativa: true,
        validaAte: { gt: agora },
      },
      include: {
        perfilFornecedor: {
          include: {
            bairro: true,
            disponibilidadeAgora: {
              select: {
                aberto: true,
                abertoAte: true,
                raioKm: true,
              },
            },
          },
        },
        itemAgora: true,
      },
      orderBy: { validaAte: 'asc' },
    });
  }

  async buscarItemDoFornecedor(itemId: string, perfilFornecedorId: string): Promise<ItemAgora | null> {
    return this.prisma.itemAgora.findFirst({
      where: {
        id: itemId,
        perfilFornecedorId,
      },
    });
  }
}
