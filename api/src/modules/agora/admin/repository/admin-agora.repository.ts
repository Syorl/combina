import { Injectable } from '@nestjs/common';
import {
  AlvoDenuncia,
  PerfilFornecedor,
  Prisma,
  StatusChamadoAgora,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../shared/prisma/prisma.service';

@Injectable()
export class AdminAgoraRepository {
  constructor(private readonly prisma: PrismaService) {}

  async obterFornecedoresAbertosAgora(agora: Date = new Date()) {
    return this.prisma.disponibilidadeAgora.findMany({
      where: {
        aberto: true,
        OR: [{ abertoAte: null }, { abertoAte: { gt: agora } }],
        perfilFornecedor: {
          statusAprovacao: 'APROVADO',
        },
      },
      include: {
        perfilFornecedor: {
          include: {
            bairro: true,
            pedidosAgora: {
              where: {
                status: {
                  in: [
                    StatusPedidoAgora.AGUARDANDO,
                    StatusPedidoAgora.ACEITO,
                    StatusPedidoAgora.PREPARANDO,
                    StatusPedidoAgora.A_CAMINHO,
                    StatusPedidoAgora.PRONTO,
                  ],
                },
              },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { atualizadoEm: 'desc' },
    });
  }

  async obterPedidosHoje(inicioDoDia: Date) {
    return this.prisma.pedidoAgora.findMany({
      where: {
        criadoEm: { gte: inicioDoDia },
      },
      include: {
        cliente: { select: { id: true, nome: true, email: true } },
        perfilFornecedor: {
          select: { id: true, nomeComercial: true, usuarioId: true },
        },
        bairro: { select: { id: true, nome: true } },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async obterChamadosEmAndamento(agora: Date = new Date()) {
    return this.prisma.chamadoAgora.findMany({
      where: {
        status: StatusChamadoAgora.ABERTO,
        expiraEm: { gt: agora },
      },
      include: {
        cliente: { select: { id: true, nome: true } },
        bairro: { select: { id: true, nome: true } },
        respostas: { select: { id: true } },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async obterTodosPedidosParaMetricas() {
    return this.prisma.pedidoAgora.findMany({
      include: {
        bairro: { select: { id: true, nome: true } },
        itens: {
          include: {
            itemAgora: { select: { categoria: true } },
          },
        },
        historico: {
          where: {
            statusNovo: {
              in: [
                StatusPedidoAgora.ACEITO,
                StatusPedidoAgora.AGUARDANDO,
                StatusPedidoAgora.RECUSADO,
                StatusPedidoAgora.EXPIRADO,
                StatusPedidoAgora.CANCELADO,
              ],
            },
          },
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  async obterFornecedoresComContagens() {
    return this.prisma.perfilFornecedor.findMany({
      where: {
        statusAprovacao: 'APROVADO',
      },
      include: {
        bairro: { select: { nome: true } },
        disponibilidadeAgora: {
          select: { aberto: true, abertoAte: true },
        },
        pedidosAgora: {
          select: {
            id: true,
            status: true,
            cancelamentoEmCimaDaHora: true,
            canceladoPor: true,
          },
        },
      },
    });
  }

  async obterAvaliacoesItensDenunciadas() {
    // 1. Busca avaliações de item com denúncia aberta ou procedentes
    const denuncias = await this.prisma.denuncia.findMany({
      where: {
        alvo: AlvoDenuncia.AVALIACAO,
      },
      select: {
        alvoId: true,
        motivo: true,
      },
    });

    const mapaMotivos = new Map<string, string>();
    denuncias.forEach((d) => mapaMotivos.set(d.alvoId, d.motivo));

    // Busca avaliações de itens (recentes ou com denúncia ou com nota baixa <= 2)
    const avaliacoesItens = await this.prisma.avaliacaoItem.findMany({
      where: {
        OR: [
          { id: { in: Array.from(mapaMotivos.keys()) } },
          { nota: { lte: 2 } },
          { ocultadaEm: { not: null } },
        ],
      },
      include: {
        itemAgora: {
          select: {
            nome: true,
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
          },
        },
        autor: { select: { id: true, nome: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });

    return avaliacoesItens.map((av) => ({
      ...av,
      motivoDenuncia: mapaMotivos.get(av.id) ?? (av.nota <= 2 ? 'Nota baixa crítica' : undefined),
    }));
  }

  async obterOfertasAtivas(agora: Date = new Date()) {
    return this.prisma.ofertaAgora.findMany({
      where: {
        ativa: true,
        validaAte: { gt: agora },
      },
      include: {
        perfilFornecedor: {
          select: { id: true, nomeComercial: true },
        },
        itemAgora: {
          select: { id: true, nome: true },
        },
      },
      orderBy: { validaAte: 'asc' },
    });
  }

  async buscarPerfilFornecedorPorId(id: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { id },
    });
  }

  async pausarFornecedorAgora(perfilFornecedorId: string, agora: Date = new Date()) {
    return this.prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId },
      update: {
        aberto: false,
        abertoAte: agora,
      },
      create: {
        perfilFornecedorId,
        aberto: false,
        abertoAte: agora,
      },
    });
  }

  async criarNotificacao(dados: {
    usuarioId: string;
    tipo: TipoNotificacao;
    titulo: string;
    mensagem: string;
    link?: string;
  }) {
    return this.prisma.notificacao.create({
      data: {
        usuarioId: dados.usuarioId,
        tipo: dados.tipo,
        titulo: dados.titulo,
        mensagem: dados.mensagem,
        link: dados.link ?? '',
      },
    });
  }

  async encerrarOferta(ofertaId: string) {
    return this.prisma.ofertaAgora.update({
      where: { id: ofertaId },
      data: { ativa: false },
    });
  }

  async buscarOfertaPorId(id: string) {
    return this.prisma.ofertaAgora.findUnique({
      where: { id },
    });
  }

  async ocultarAvaliacaoItem(avaliacaoId: string, agora: Date = new Date()) {
    return this.prisma.avaliacaoItem.update({
      where: { id: avaliacaoId },
      data: { ocultadaEm: agora },
    });
  }

  async buscarAvaliacaoItemPorId(id: string) {
    return this.prisma.avaliacaoItem.findUnique({
      where: { id },
    });
  }

  async obterPedidosCompletosParaCsv() {
    return this.prisma.pedidoAgora.findMany({
      include: {
        cliente: { select: { nome: true, email: true } },
        perfilFornecedor: { select: { nomeComercial: true } },
        bairro: { select: { nome: true } },
        itens: { select: { nome: true, quantidade: true, precoUnitario: true, subtotal: true } },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }
}
