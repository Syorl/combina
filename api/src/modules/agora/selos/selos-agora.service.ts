import { Injectable } from '@nestjs/common';
import {
  PapelAvaliacao,
  PapelCancelamento,
  PapelCancelamentoAgora,
  PerfilUsuario,
  Prisma,
  StatusContratacao,
  StatusPedidoAgora,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  calcularSeloOrganizadorConfiavel,
  calcularSeloRespondeRapido,
  calcularSeloSuperFornecedor,
} from '../avaliacoes/utils/selos-agora';

export interface IndicadoresReputacaoFornecedor {
  notaMedia: number | null;
  totalAvaliacoes: number;
  respondeRapido: boolean;
  superFornecedor: boolean;
  selos: string[];
  cancelamentosEmCimaDaHora90d: number;
}

export interface IndicadoresReputacaoOrganizador {
  notaMedia: number | null;
  totalAvaliacoes: number;
  organizadorConfiavel: boolean;
  selos: string[];
  cancelamentosEmCimaDaHora90d: number;
}

@Injectable()
export class SelosAgoraService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Obtém a reputação consolidada do fornecedor somando avaliações de contratação e do Agora,
   * calculando os selos RESPONDE_RAPIDO e SUPER_FORNECEDOR e o contador de cancelamentos em cima da hora.
   */
  async obterSelosEIndicadoresFornecedor(
    perfilFornecedorId: string,
  ): Promise<IndicadoresReputacaoFornecedor> {
    const agora = new Date();
    const data90dAtras = new Date(agora.getTime() - 90 * 24 * 60 * 60 * 1000);

    // 1. Avaliações de Contratação (reveladas)
    const avaliacoesContratacao = await this.prisma.avaliacao.findMany({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        ocultadaEm: null,
      },
      select: { nota: true },
    });

    // 2. Avaliações do Combina Agora (reveladas)
    const avaliacoesAgora = await this.prisma.avaliacaoAgora.findMany({
      where: {
        pedido: { perfilFornecedorId },
        autorPapel: PerfilUsuario.ORGANIZADOR,
        revelada: true,
      },
      select: { nota: true },
    });

    const todasNotas: number[] = [
      ...avaliacoesContratacao.map((a) => Number(a.nota)),
      ...avaliacoesAgora.map((a) => a.nota),
    ];

    const totalAvaliacoes = todasNotas.length;
    const notaMedia =
      totalAvaliacoes > 0
        ? Number((todasNotas.reduce((sum, n) => sum + n, 0) / totalAvaliacoes).toFixed(1))
        : null;

    // 3. Tempos de aceite para o selo RESPONDE_RAPIDO (últimos 20 pedidos e chamados)
    // Pedidos Agora que foram aceitos
    const historicosAceite = await this.prisma.historicoPedidoAgora.findMany({
      where: {
        pedido: { perfilFornecedorId },
        status: StatusPedidoAgora.ACEITO,
      },
      include: {
        pedido: { select: { criadoEm: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });

    const temposPedidosSegundos = historicosAceite.map((h) => {
      const ms = h.criadoEm.getTime() - h.pedido.criadoEm.getTime();
      return Math.max(0, Math.round(ms / 1000));
    });

    // Chamados Agora respondidos
    const respostasChamado = await this.prisma.respostaChamadoAgora.findMany({
      where: {
        perfilFornecedorId,
        aceito: true,
        respondidoEm: { not: null },
      },
      include: {
        chamado: { select: { criadoEm: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });

    const temposChamadosSegundos = respostasChamado.map((r) => {
      const ms = (r.respondidoEm?.getTime() ?? r.criadoEm.getTime()) - r.chamado.criadoEm.getTime();
      return Math.max(0, Math.round(ms / 1000));
    });

    const todosTemposSegundos = [...temposPedidosSegundos, ...temposChamadosSegundos].slice(-20);
    const respondeRapido = calcularSeloRespondeRapido(todosTemposSegundos);

    // 4. Cancelamentos nos últimos 90 dias
    const [cancelamentosContratacao, cancelamentosAgora, totalContratacoes90d, totalPedidosAgora90d] =
      await Promise.all([
        this.prisma.contratacao.count({
          where: {
            perfilFornecedorId,
            status: StatusContratacao.CANCELADA,
            canceladoPor: PapelCancelamento.FORNECEDOR,
            canceladaEm: { gte: data90dAtras },
          },
        }),
        this.prisma.pedidoAgora.count({
          where: {
            perfilFornecedorId,
            canceladoPor: PapelCancelamentoAgora.FORNECEDOR,
            cancelamentoEmCimaDaHora: true,
            atualizadoEm: { gte: data90dAtras },
          },
        }),
        this.prisma.contratacao.count({
          where: {
            perfilFornecedorId,
            criadoEm: { gte: data90dAtras },
            status: { in: [StatusContratacao.ATIVA, StatusContratacao.CANCELADA] },
          },
        }),
        this.prisma.pedidoAgora.count({
          where: {
            perfilFornecedorId,
            criadoEm: { gte: data90dAtras },
          },
        }),
      ]);

    const totalCancelamentos90d = cancelamentosContratacao + cancelamentosAgora;
    const totalAtendimentos90d = totalContratacoes90d + totalPedidosAgora90d;

    const superFornecedor = calcularSeloSuperFornecedor({
      notaMedia,
      totalAvaliacoes,
      totalCancelamentosPeloFornecedor90d: totalCancelamentos90d,
      totalPedidosOuContratacoes90d: totalAtendimentos90d,
    });

    const selos: string[] = [];
    if (respondeRapido) selos.push('RESPONDE_RAPIDO');
    if (superFornecedor) selos.push('SUPER_FORNECEDOR');

    return {
      notaMedia,
      totalAvaliacoes,
      respondeRapido,
      superFornecedor,
      selos,
      cancelamentosEmCimaDaHora90d: totalCancelamentos90d,
    };
  }

  /**
   * Obtém a reputação consolidada do organizador somando avaliações de contratação e do Agora,
   * calculando o selo ORGANIZADOR_CONFIAVEL e o contador de cancelamentos em cima da hora.
   */
  async obterSelosEIndicadoresOrganizador(
    organizadorId: string,
  ): Promise<IndicadoresReputacaoOrganizador> {
    const agora = new Date();
    const data90dAtras = new Date(agora.getTime() - 90 * 24 * 60 * 60 * 1000);

    // 1. Avaliações de Contratação (feitas por fornecedores para o organizador)
    const avaliacoesContratacao = await this.prisma.avaliacao.findMany({
      where: {
        contratacao: { evento: { organizadorId } },
        autor: PapelAvaliacao.FORNECEDOR,
        revelada: true,
        ocultadaEm: null,
      },
      select: { nota: true },
    });

    // 2. Avaliações do Combina Agora (feitas por fornecedores para o cliente)
    const avaliacoesAgora = await this.prisma.avaliacaoAgora.findMany({
      where: {
        pedido: { clienteId: organizadorId },
        autorPapel: PerfilUsuario.FORNECEDOR,
        revelada: true,
      },
      select: { nota: true },
    });

    const todasNotas: number[] = [
      ...avaliacoesContratacao.map((a) => Number(a.nota)),
      ...avaliacoesAgora.map((a) => a.nota),
    ];

    const totalAvaliacoes = todasNotas.length;
    const notaMedia =
      totalAvaliacoes > 0
        ? Number((todasNotas.reduce((sum, n) => sum + n, 0) / totalAvaliacoes).toFixed(1))
        : null;

    // 3. Cancelamentos em cima da hora nos últimos 90 dias
    const cancelamentosAgoraEmCimaDaHora = await this.prisma.pedidoAgora.count({
      where: {
        clienteId: organizadorId,
        canceladoPor: PapelCancelamentoAgora.CLIENTE,
        cancelamentoEmCimaDaHora: true,
        atualizadoEm: { gte: data90dAtras },
      },
    });

    const cancelamentosEmCimaDaHora90d = cancelamentosAgoraEmCimaDaHora;

    const organizadorConfiavel = calcularSeloOrganizadorConfiavel({
      notaMedia,
      totalAvaliacoes,
      cancelamentosEmCimaDaHora90d,
    });

    const selos: string[] = [];
    if (organizadorConfiavel) selos.push('ORGANIZADOR_CONFIAVEL');

    return {
      notaMedia,
      totalAvaliacoes,
      organizadorConfiavel,
      selos,
      cancelamentosEmCimaDaHora90d,
    };
  }
}
