import { Injectable } from '@nestjs/common';
import {
  Prisma,
  StatusAprovacaoFornecedor,
  StatusPedidoAgora,
  type DisponibilidadeAgora,
  type HistoricoPedidoAgora,
  type ItemAgora,
  type PedidoAgora,
  type PerfilFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { liberarBeneficiosDoPedido } from '../../cupons/service/beneficios-pedido';

/** Saídas em que o pedido não vira venda: o cupom e o prêmio de fidelidade usados nele voltam. */
const SAIDAS_SEM_VENDA: StatusPedidoAgora[] = [StatusPedidoAgora.RECUSADO, StatusPedidoAgora.CANCELADO, StatusPedidoAgora.EXPIRADO];

export const STATUS_EM_ANDAMENTO: StatusPedidoAgora[] = [
  StatusPedidoAgora.AGUARDANDO,
  StatusPedidoAgora.ACEITO,
  StatusPedidoAgora.PREPARANDO,
  StatusPedidoAgora.A_CAMINHO,
  StatusPedidoAgora.PRONTO,
];

@Injectable()
export class AgoraRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // Perfil Fornecedor
  // ---------------------------------------------------------------------------

  async buscarPerfilPorUsuarioId(usuarioId: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });
  }

  async buscarPerfilPorId(id: string): Promise<
    (PerfilFornecedor & {
      disponibilidadeAgora: DisponibilidadeAgora | null;
      bairro: { id: string; nome: string; latitude: Prisma.Decimal; longitude: Prisma.Decimal } | null;
      usuario: { id: string; nome: string };
    }) | null
  > {
    return this.prisma.perfilFornecedor.findUnique({
      where: { id },
      include: {
        disponibilidadeAgora: true,
        bairro: {
          select: { id: true, nome: true, latitude: true, longitude: true },
        },
        usuario: {
          select: { id: true, nome: true },
        },
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Disponibilidade
  // ---------------------------------------------------------------------------

  async buscarDisponibilidade(perfilFornecedorId: string): Promise<DisponibilidadeAgora | null> {
    return this.prisma.disponibilidadeAgora.findUnique({
      where: { perfilFornecedorId },
    });
  }

  async salvarDisponibilidade(
    perfilFornecedorId: string,
    dados: {
      aberto: boolean;
      abertoAte?: Date | null;
      raioKm: number;
      capacidadePedidosSimultaneos: number;
      entrega: boolean;
      retirada: boolean;
      taxaEntrega: Prisma.Decimal;
      pedidoMinimo?: Prisma.Decimal | null;
    },
  ): Promise<DisponibilidadeAgora> {
    return this.prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId },
      create: {
        perfilFornecedorId,
        ...dados,
      },
      update: {
        ...dados,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Itens
  // ---------------------------------------------------------------------------

  async listarItensDoFornecedor(perfilFornecedorId: string): Promise<ItemAgora[]> {
    return this.prisma.itemAgora.findMany({
      where: { perfilFornecedorId },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async listarItensAtivosDoFornecedor(perfilFornecedorId: string): Promise<ItemAgora[]> {
    return this.prisma.itemAgora.findMany({
      where: { perfilFornecedorId, ativo: true },
      orderBy: { nome: 'asc' },
    });
  }

  async buscarItemPorId(id: string): Promise<ItemAgora | null> {
    return this.prisma.itemAgora.findUnique({
      where: { id },
    });
  }

  async criarItem(dados: Prisma.ItemAgoraUncheckedCreateInput): Promise<ItemAgora> {
    return this.prisma.itemAgora.create({
      data: dados,
    });
  }

  async atualizarItem(id: string, dados: Prisma.ItemAgoraUpdateInput): Promise<ItemAgora> {
    return this.prisma.itemAgora.update({
      where: { id },
      data: dados,
    });
  }

  async desativarItem(id: string): Promise<ItemAgora> {
    return this.prisma.itemAgora.update({
      where: { id },
      data: { ativo: false },
    });
  }

  async excluirItemSePossivel(id: string): Promise<boolean> {
    const pedidosComItem = await this.prisma.itemPedidoAgora.count({
      where: { itemAgoraId: id },
    });
    if (pedidosComItem > 0) {
      await this.prisma.itemAgora.update({
        where: { id },
        data: { ativo: false },
      });
      return false;
    }
    await this.prisma.itemAgora.delete({
      where: { id },
    });
    return true;
  }

  // ---------------------------------------------------------------------------
  // Pedidos
  // ---------------------------------------------------------------------------

  async contarPedidosEmAndamento(perfilFornecedorId: string): Promise<number> {
    return this.prisma.pedidoAgora.count({
      where: {
        perfilFornecedorId,
        status: { in: STATUS_EM_ANDAMENTO },
      },
    });
  }

  async criarPedidoEmTransacao(dados: {
    clienteId: string;
    perfilFornecedorId: string;
    modo: any;
    bairroId?: string | null;
    endereco?: string | null;
    horarioDesejado?: string | null;
    numeroPessoas?: number | null;
    observacao?: string | null;
    subtotal: Prisma.Decimal;
    taxaEntrega: Prisma.Decimal;
    total: Prisma.Decimal;
    expiraEm: Date;
    /** Cupom e fidelidade: rodam na mesma transação do pedido e devolvem os descontos (o total final sai daqui). */
    beneficios?: (tx: Prisma.TransactionClient, pedidoId: string) => Promise<{ desconto: Prisma.Decimal; descontoFidelidade: Prisma.Decimal; cupomId: string | null }>;
    itens: Array<{
      itemAgoraId?: string | null;
      nome: string;
      quantidade: number;
      precoUnitario: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      observacao?: string | null;
    }>;
  }): Promise<any> {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedidoAgora.create({
        data: {
          clienteId: dados.clienteId,
          perfilFornecedorId: dados.perfilFornecedorId,
          modo: dados.modo,
          bairroId: dados.bairroId,
          endereco: dados.endereco,
          horarioDesejado: dados.horarioDesejado,
          numeroPessoas: dados.numeroPessoas,
          observacao: dados.observacao,
          subtotal: dados.subtotal,
          taxaEntrega: dados.taxaEntrega,
          total: dados.total,
          expiraEm: dados.expiraEm,
          status: StatusPedidoAgora.AGUARDANDO,
          itens: {
            create: dados.itens.map((i) => ({
              itemAgoraId: i.itemAgoraId,
              nome: i.nome,
              quantidade: i.quantidade,
              precoUnitario: i.precoUnitario,
              subtotal: i.subtotal,
              observacao: i.observacao,
            })),
          },
          historico: {
            create: {
              statusAnterior: null,
              statusNovo: StatusPedidoAgora.AGUARDANDO,
              autorId: dados.clienteId,
              autorDescricao: 'CLIENTE',
            },
          },
        },
        include: {
          itens: true,
          historico: true,
          perfilFornecedor: {
            select: {
              id: true,
              usuarioId: true,
              nomeComercial: true,
            },
          },
        },
      });

      if (!dados.beneficios) return pedido;
      const b = await dados.beneficios(tx, pedido.id);
      if (b.desconto.isZero() && b.descontoFidelidade.isZero()) return pedido;
      return tx.pedidoAgora.update({
        where: { id: pedido.id },
        data: {
          desconto: b.desconto,
          descontoFidelidade: b.descontoFidelidade,
          cupomId: b.cupomId,
          total: dados.subtotal.add(dados.taxaEntrega).sub(b.desconto).sub(b.descontoFidelidade),
        },
        include: {
          itens: true,
          historico: true,
          perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
        },
      });
    });
  }

  async buscarPedidoPorId(id: string): Promise<any | null> {
    return this.prisma.pedidoAgora.findUnique({
      where: { id },
      include: {
        itens: true,
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
        cliente: {
          select: { id: true, nome: true, email: true, telefone: true },
        },
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
            nomeComercial: true,
            telefone: true,
            bairro: { select: { id: true, nome: true } },
            cidade: true,
            uf: true,
          },
        },
        bairro: {
          select: { id: true, nome: true },
        },
        avaliacoes: {
          select: {
            id: true,
            autorId: true,
            autorPapel: true,
            nota: true,
            etiquetas: true,
            revelada: true,
            criadoEm: true,
          },
        },
      },
    });
  }

  async listarPedidosDoCliente(clienteId: string): Promise<any[]> {
    return this.prisma.pedidoAgora.findMany({
      where: { clienteId },
      include: {
        itens: true,
        perfilFornecedor: {
          select: {
            id: true,
            nomeComercial: true,
            logoUrl: true,
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async listarPedidosDoFornecedor(
    perfilFornecedorId: string,
    status?: StatusPedidoAgora,
  ): Promise<any[]> {
    return this.prisma.pedidoAgora.findMany({
      where: {
        perfilFornecedorId,
        ...(status ? { status } : {}),
      },
      include: {
        itens: true,
        cliente: {
          select: { id: true, nome: true, telefone: true },
        },
        bairro: {
          select: { id: true, nome: true },
        },
        avaliacoes: {
          select: {
            id: true,
            autorId: true,
            autorPapel: true,
            nota: true,
            etiquetas: true,
            revelada: true,
            criadoEm: true,
          },
        },
      },
      orderBy: [
        // Em fila: pedidos aguardando primeiro, ordenados por tempo de expiração
        { status: 'asc' },
        { expiraEm: 'asc' },
        { criadoEm: 'desc' },
      ],
    });
  }

  async transacionarAceitePedido(
    pedidoId: string,
    usuarioId: string,
  ): Promise<any> {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedidoAgora.findUnique({
        where: { id: pedidoId },
        include: {
          itens: true,
          perfilFornecedor: {
            include: { disponibilidadeAgora: true },
          },
        },
      });

      if (!pedido) {
        throw new Error('PEDIDO_NAO_ENCONTRADO');
      }

      if (pedido.status !== StatusPedidoAgora.AGUARDANDO) {
        throw new Error('STATUS_INVALIDO');
      }

      if (pedido.expiraEm && pedido.expiraEm.getTime() <= Date.now()) {
        throw new Error('PEDIDO_EXPIRADO');
      }

      // Checa capacidade simultânea
      const capacidade = pedido.perfilFornecedor.disponibilidadeAgora?.capacidadePedidosSimultaneos ?? 5;
      const emAndamento = await tx.pedidoAgora.count({
        where: {
          perfilFornecedorId: pedido.perfilFornecedorId,
          status: { in: STATUS_EM_ANDAMENTO },
        },
      });
      // Note: o próprio pedido já é AGUARDANDO (está em andamento). Se >= capacidade + 1, bloqueia.
      if (emAndamento > capacidade) {
        throw new Error('CAPACIDADE_EXCEDIDA');
      }

      // Trava o pedido: só um aceite vence, mesmo com dois cliques simultâneos.
      const travado = await tx.pedidoAgora.updateMany({
        where: { id: pedidoId, status: StatusPedidoAgora.AGUARDANDO },
        data: { status: StatusPedidoAgora.AGUARDANDO },
      });
      if (travado.count === 0) {
        throw new Error('STATUS_INVALIDO');
      }

      // Reserva de estoque atômica: o decremento só acontece se ainda houver estoque (nunca fica negativo).
      for (const itemPedido of pedido.itens) {
        if (itemPedido.itemAgoraId) {
          const reservado = await tx.itemAgora.updateMany({
            where: { id: itemPedido.itemAgoraId, estoqueDia: { gte: itemPedido.quantidade } },
            data: { estoqueDia: { decrement: itemPedido.quantidade } },
          });
          if (reservado.count === 0) {
            const itemOriginal = await tx.itemAgora.findUnique({ where: { id: itemPedido.itemAgoraId } });
            // estoqueDia nulo = sem limite; qualquer outro caso é falta de estoque.
            if (itemOriginal && itemOriginal.estoqueDia !== null) {
              throw new Error(`ESTOQUE_INSUFICIENTE:${itemOriginal.nome}`);
            }
          }
        }
      }

      // Atualiza status do pedido para ACEITO
      const pedidoAtualizado = await tx.pedidoAgora.update({
        where: { id: pedidoId },
        data: {
          status: StatusPedidoAgora.ACEITO,
          historico: {
            create: {
              statusAnterior: StatusPedidoAgora.AGUARDANDO,
              statusNovo: StatusPedidoAgora.ACEITO,
              autorId: usuarioId,
              autorDescricao: 'FORNECEDOR',
            },
          },
        },
        include: {
          itens: true,
          historico: true,
          cliente: { select: { id: true, nome: true } },
          perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
        },
      });

      return pedidoAtualizado;
    });
  }

  async atualizarStatusPedido(
    pedidoId: string,
    statusNovo: StatusPedidoAgora,
    dadosHistorico: {
      autorId?: string | null;
      autorDescricao: string;
      motivo?: string | null;
    },
    dadosExtras?: {
      motivoRecusa?: string;
      motivoCancelamento?: string;
      canceladoPor?: any;
      cancelamentoEmCimaDaHora?: boolean;
    },
  ): Promise<any> {
    return this.prisma.$transaction(async (tx) => {
    const pedidoAtual = await tx.pedidoAgora.findUnique({
      where: { id: pedidoId },
      select: { status: true },
    });

    if (SAIDAS_SEM_VENDA.includes(statusNovo)) await liberarBeneficiosDoPedido(tx, pedidoId);

    return tx.pedidoAgora.update({
      where: { id: pedidoId },
      data: {
        status: statusNovo,
        ...dadosExtras,
        historico: {
          create: {
            statusAnterior: pedidoAtual?.status,
            statusNovo,
            autorId: dadosHistorico.autorId,
            autorDescricao: dadosHistorico.autorDescricao,
            motivo: dadosHistorico.motivo,
          },
        },
      },
      include: {
        itens: true,
        historico: true,
        cliente: { select: { id: true, nome: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });
    });
  }

  async transacionarCancelamentoComDevolucaoEstoque(
    pedidoId: string,
    dadosHistorico: {
      autorId?: string | null;
      autorDescricao: string;
      motivo?: string | null;
    },
    devolverEstoque: boolean,
    canceladoPor: any,
    cancelamentoEmCimaDaHora: boolean,
  ): Promise<any> {
    return this.prisma.$transaction(async (tx) => {
      const pedido = await tx.pedidoAgora.findUnique({
        where: { id: pedidoId },
        include: { itens: true },
      });

      if (!pedido) throw new Error('PEDIDO_NAO_ENCONTRADO');

      await liberarBeneficiosDoPedido(tx, pedidoId);

      if (devolverEstoque) {
        for (const itemPedido of pedido.itens) {
          if (itemPedido.itemAgoraId) {
            // Incremento atômico; itens sem limite (estoqueDia nulo) ficam como estão.
            await tx.itemAgora.updateMany({
              where: { id: itemPedido.itemAgoraId, estoqueDia: { not: null } },
              data: { estoqueDia: { increment: itemPedido.quantidade } },
            });
          }
        }
      }

      return tx.pedidoAgora.update({
        where: { id: pedidoId },
        data: {
          status: StatusPedidoAgora.CANCELADO,
          canceladoPor,
          cancelamentoEmCimaDaHora,
          motivoCancelamento: dadosHistorico.motivo,
          historico: {
            create: {
              statusAnterior: pedido.status,
              statusNovo: StatusPedidoAgora.CANCELADO,
              autorId: dadosHistorico.autorId,
              autorDescricao: dadosHistorico.autorDescricao,
              motivo: dadosHistorico.motivo,
            },
          },
        },
        include: {
          itens: true,
          historico: true,
          cliente: { select: { id: true, nome: true } },
          perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
        },
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Expiração (Cron e Leitura preguiçosa)
  // ---------------------------------------------------------------------------

  async buscarPedidosExpirados(agora: Date): Promise<any[]> {
    return this.prisma.pedidoAgora.findMany({
      where: {
        status: StatusPedidoAgora.AGUARDANDO,
        expiraEm: { lte: agora },
      },
      include: {
        perfilFornecedor: {
          select: { usuarioId: true },
        },
      },
    });
  }

  async expirarPedido(pedidoId: string): Promise<any> {
    return this.prisma.$transaction(async (tx) => {
    await liberarBeneficiosDoPedido(tx, pedidoId);
    return tx.pedidoAgora.update({
      where: { id: pedidoId },
      data: {
        status: StatusPedidoAgora.EXPIRADO,
        historico: {
          create: {
            statusAnterior: StatusPedidoAgora.AGUARDANDO,
            statusNovo: StatusPedidoAgora.EXPIRADO,
            autorDescricao: 'SISTEMA',
            motivo: 'Tempo limite de resposta de 10 minutos excedido.',
          },
        },
      },
      include: {
        itens: true,
        historico: true,
        cliente: { select: { id: true, nome: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });
    });
  }

  // ---------------------------------------------------------------------------
  // Busca de Fornecedores Abertos
  // ---------------------------------------------------------------------------

  async buscarCandidatosAbertos(filtros: {
    municipioId?: number;
    categoria?: any;
    modo?: any;
    busca?: string;
  }): Promise<any[]> {
    const agora = new Date();

    const where: Prisma.PerfilFornecedorWhereInput = {
      statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      disponibilidadeAgora: {
        aberto: true,
        OR: [{ abertoAte: null }, { abertoAte: { gt: agora } }],
        ...(filtros.modo === 'ENTREGA' ? { entrega: true } : {}),
        ...(filtros.modo === 'RETIRADA' ? { retirada: true } : {}),
      },
      ...(filtros.municipioId ? { municipioId: filtros.municipioId } : {}),
      ...(filtros.busca
        ? {
            OR: [
              { nomeComercial: { contains: filtros.busca, mode: 'insensitive' } },
              {
                itensAgora: {
                  some: {
                    ativo: true,
                    nome: { contains: filtros.busca, mode: 'insensitive' },
                  },
                },
              },
            ],
          }
        : {}),
      ...(filtros.categoria
        ? {
            itensAgora: {
              some: {
                ativo: true,
                categoria: filtros.categoria,
              },
            },
          }
        : {}),
    };

    return this.prisma.perfilFornecedor.findMany({
      where,
      include: {
        disponibilidadeAgora: true,
        bairro: {
          select: { id: true, nome: true, latitude: true, longitude: true },
        },
        municipio: {
          select: { codigoIbge: true, nome: true, latitude: true, longitude: true },
        },
        itensAgora: {
          where: { ativo: true },
          select: { tempoPreparoMin: true, categoria: true },
        },
        contratacoes: {
          include: {
            avaliacoes: {
              where: { autor: 'ORGANIZADOR' },
              select: { nota: true },
            },
          },
        },
      },
    });
  }

  async buscarBairroPorId(bairroId: string) {
    return this.prisma.bairro.findUnique({
      where: { id: bairroId },
      select: { id: true, nome: true, latitude: true, longitude: true, municipioId: true },
    });
  }

  // ---------------------------------------------------------------------------
  // Resumo do Fornecedor e Selos
  // ---------------------------------------------------------------------------

  async obterResumoHoje(perfilFornecedorId: string, inicioDia: Date, fimDia: Date) {
    const pedidosHoje = await this.prisma.pedidoAgora.findMany({
      where: {
        perfilFornecedorId,
        criadoEm: { gte: inicioDia, lte: fimDia },
      },
      include: {
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });

    const concluidosHoje = pedidosHoje.filter((p) => p.status === StatusPedidoAgora.CONCLUIDO);
    const faturamentoHoje = concluidosHoje.reduce((acc, p) => acc + Number(p.total), 0);

    // Tempo médio de resposta/aceite hoje
    const temposAceiteMs: number[] = [];
    for (const pedido of pedidosHoje) {
      const eventoAceite = pedido.historico.find((h) => h.statusNovo === StatusPedidoAgora.ACEITO);
      if (eventoAceite) {
        temposAceiteMs.push(eventoAceite.criadoEm.getTime() - pedido.criadoEm.getTime());
      }
    }
    const tempoMedioAceiteMin =
      temposAceiteMs.length > 0
        ? Math.round((temposAceiteMs.reduce((a, b) => a + b, 0) / temposAceiteMs.length / 60000) * 10) / 10
        : null;

    return {
      totalPedidosHoje: pedidosHoje.length,
      pedidosConcluidosHoje: concluidosHoje.length,
      faturamentoHoje: faturamentoHoje.toFixed(2),
      tempoMedioAceiteMin,
      pedidosPorStatus: {
        aguardando: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.AGUARDANDO).length,
        aceito: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.ACEITO).length,
        preparando: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.PREPARANDO).length,
        aCaminho: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.A_CAMINHO).length,
        pronto: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.PRONTO).length,
        concluido: concluidosHoje.length,
        recusado: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.RECUSADO).length,
        cancelado: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.CANCELADO).length,
        expirado: pedidosHoje.filter((p) => p.status === StatusPedidoAgora.EXPIRADO).length,
      },
    };
  }

  async calcularSelosFornecedor(perfilFornecedorId: string): Promise<{
    selos: string[];
    medianaAceiteMin: number | null;
    cancelamentosEmCimaDaHora90d: number;
    notaMedia: number;
    totalAvaliacoes: number;
  }> {
    const selos: string[] = [];
    const noventaDiasAtras = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    // Cancelamentos em cima da hora pelo fornecedor nos últimos 90 dias
    const cancelamentosEmCimaDaHora90d = await this.prisma.pedidoAgora.count({
      where: {
        perfilFornecedorId,
        canceladoPor: 'FORNECEDOR',
        cancelamentoEmCimaDaHora: true,
        criadoEm: { gte: noventaDiasAtras },
      },
    });

    // Mediana de tempo de aceite nos últimos 20 pedidos que foram aceitos
    const ultimosPedidosAceitos = await this.prisma.pedidoAgora.findMany({
      where: {
        perfilFornecedorId,
        historico: {
          some: { statusNovo: StatusPedidoAgora.ACEITO },
        },
      },
      include: {
        historico: {
          where: { statusNovo: StatusPedidoAgora.ACEITO },
          take: 1,
        },
      },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });

    let medianaAceiteMin: number | null = null;
    if (ultimosPedidosAceitos.length >= 5) {
      const duracoesMin = ultimosPedidosAceitos.map((p) => {
        const aceite = p.historico[0];
        return (aceite.criadoEm.getTime() - p.criadoEm.getTime()) / 60000;
      });
      duracoesMin.sort((a, b) => a - b);
      const meio = Math.floor(duracoesMin.length / 2);
      medianaAceiteMin =
        duracoesMin.length % 2 !== 0
          ? duracoesMin[meio]
          : (duracoesMin[meio - 1] + duracoesMin[meio]) / 2;

      if (medianaAceiteMin < 5) {
        selos.push('RESPONDE_RAPIDO');
      }
    }

    // Avaliações do fornecedor (contratações + avaliações do Agora)
    const avaliacoesContratacao = await this.prisma.avaliacao.findMany({
      where: {
        contratacao: { perfilFornecedorId },
        autor: 'ORGANIZADOR',
        revelada: true,
      },
      select: { nota: true },
    });

    const avaliacoesAgora = await this.prisma.avaliacaoAgora.findMany({
      where: {
        pedido: { perfilFornecedorId },
        autorPapel: 'ORGANIZADOR',
        revelada: true,
      },
      select: { nota: true },
    });

    const todasNotas: number[] = [
      ...avaliacoesContratacao.map((a) => Number(a.nota)),
      ...avaliacoesAgora.map((a) => Number(a.nota)),
    ];
    const totalAvaliacoes = todasNotas.length;
    const notaMedia =
      totalAvaliacoes > 0
        ? Math.round((todasNotas.reduce((a, b) => a + b, 0) / totalAvaliacoes) * 10) / 10
        : 0;

    // Total de pedidos atendidos/cancelados nos últimos 90 dias
    const totalPedidos90d = await this.prisma.pedidoAgora.count({
      where: {
        perfilFornecedorId,
        criadoEm: { gte: noventaDiasAtras },
      },
    });

    const taxaCancelamentoFornecedor =
      totalPedidos90d > 0 ? cancelamentosEmCimaDaHora90d / totalPedidos90d : 0;

    // SUPER_FORNECEDOR: nota >= 4.8 com >= 10 avaliações e < 5% cancelamento pelo fornecedor em 90d
    if (notaMedia >= 4.8 && totalAvaliacoes >= 10 && taxaCancelamentoFornecedor < 0.05) {
      selos.push('SUPER_FORNECEDOR');
    }

    return {
      selos,
      medianaAceiteMin: medianaAceiteMin ? Math.round(medianaAceiteMin * 10) / 10 : null,
      cancelamentosEmCimaDaHora90d,
      notaMedia,
      totalAvaliacoes,
    };
  }

  // ---------------------------------------------------------------------------
  // Último Repetível
  // ---------------------------------------------------------------------------

  async buscarUltimoPedidoConcluido(clienteId: string) {
    return this.prisma.pedidoAgora.findFirst({
      where: {
        clienteId,
        status: StatusPedidoAgora.CONCLUIDO,
      },
      include: {
        itens: true,
        perfilFornecedor: {
          include: {
            disponibilidadeAgora: true,
            itensAgora: { where: { ativo: true } },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }
}
