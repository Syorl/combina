import { Injectable } from '@nestjs/common';
import { PapelAvaliacao, PapelCancelamento, StatusContratacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FiltroQualidadeDto } from '../dto/admin-qualidade.dto';

export interface FornecedorQualidadeItem {
  id: string;
  perfilId: string;
  usuarioId: string;
  nomeComercial: string;
  cidade: string;
  uf: string;
  statusAprovacao: string;
  notaMedia: number | null;
  totalAvaliacoes: number;
  pedidosRecebidos: number;
  pedidosRespondidos: number;
  taxaResposta: number;
  tempoMedioRespostaMinutos: number;
  contratacoesAtivas: number;
  cancelamentos: number;
  ocorrencias: number;
  diasInativo: number;
  inativo30Dias: boolean;
  alertas: string[];
}

@Injectable()
export class AdminQualidadeService {
  constructor(private readonly prisma: PrismaService) {}

  async obterQualidade(filtro: FiltroQualidadeDto) {
    const fornecedores = await this.prisma.perfilFornecedor.findMany({
      include: {
        usuario: {
          select: {
            id: true,
            criadoEm: true,
            atualizadoEm: true,
            sessoes: {
              where: { revogadaEm: null },
              orderBy: { ultimaAtividadeEm: 'desc' },
              take: 1,
            },
          },
        },
        servicos: {
          select: { id: true, atualizadoEm: true },
        },
      },
    });

    const agora = Date.now();
    const resultado: FornecedorQualidadeItem[] = [];

    for (const forn of fornecedores) {
      const perfilId = forn.id;
      const usuarioId = forn.usuarioId;

      // 1. Avaliações
      const aggAvaliacoes = await this.prisma.avaliacao.aggregate({
        where: {
          contratacao: { perfilFornecedorId: perfilId },
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
        },
        _avg: { nota: true },
        _count: { id: true },
      });

      const notaMedia = aggAvaliacoes._avg.nota !== null
        ? Number(aggAvaliacoes._avg.nota.toFixed(2))
        : null;
      const totalAvaliacoes = aggAvaliacoes._count.id;

      // 2. Solicitações e Tempo de Resposta
      const solicitacoes = await this.prisma.solicitacao.findMany({
        where: { perfilFornecedorId: perfilId },
        include: {
          propostas: { orderBy: { criadoEm: 'asc' }, take: 1 },
          mensagens: {
            where: { autorId: usuarioId },
            orderBy: { criadoEm: 'asc' },
            take: 1,
          },
        },
      });

      const pedidosRecebidos = solicitacoes.length;
      let pedidosRespondidos = 0;
      let somaMinutosResposta = 0;

      for (const sol of solicitacoes) {
        const primeiraProposta = sol.propostas[0];
        const primeiraMensagem = sol.mensagens[0];

        let dataResposta: Date | null = null;
        if (primeiraProposta && primeiraMensagem) {
          dataResposta =
            primeiraProposta.criadoEm < primeiraMensagem.criadoEm
              ? primeiraProposta.criadoEm
              : primeiraMensagem.criadoEm;
        } else if (primeiraProposta) {
          dataResposta = primeiraProposta.criadoEm;
        } else if (primeiraMensagem) {
          dataResposta = primeiraMensagem.criadoEm;
        }

        if (dataResposta) {
          pedidosRespondidos++;
          const diffMs = dataResposta.getTime() - sol.criadoEm.getTime();
          somaMinutosResposta += Math.max(0, Math.floor(diffMs / (1000 * 60)));
        }
      }

      const taxaResposta =
        pedidosRecebidos > 0
          ? Math.round((pedidosRespondidos / pedidosRecebidos) * 100)
          : 100;

      const tempoMedioRespostaMinutos =
        pedidosRespondidos > 0
          ? Math.round(somaMinutosResposta / pedidosRespondidos)
          : 0;

      // 3. Contratações e Cancelamentos
      const contratacoesAtivas = await this.prisma.contratacao.count({
        where: { perfilFornecedorId: perfilId, status: StatusContratacao.ATIVA },
      });

      const cancelamentos = await this.prisma.contratacao.count({
        where: {
          perfilFornecedorId: perfilId,
          status: StatusContratacao.CANCELADA,
          canceladoPor: PapelCancelamento.FORNECEDOR,
        },
      });

      // 4. Ocorrências
      const ocorrencias = await this.prisma.ocorrencia.count({
        where: { contratacao: { perfilFornecedorId: perfilId } },
      });

      // 5. Inatividade
      let ultimaAtividade = forn.atualizadoEm || forn.criadoEm || forn.usuario?.atualizadoEm || forn.usuario?.criadoEm || new Date();
      const ultimaSessao = forn.usuario?.sessoes?.[0];
      if (ultimaSessao && ultimaSessao.ultimaAtividadeEm && ultimaSessao.ultimaAtividadeEm > ultimaAtividade) {
        ultimaAtividade = ultimaSessao.ultimaAtividadeEm;
      }
      for (const serv of (forn.servicos || [])) {
        if (serv.atualizadoEm && serv.atualizadoEm > ultimaAtividade) {
          ultimaAtividade = serv.atualizadoEm;
        }
      }

      const tempoUltimaAtividade = ultimaAtividade instanceof Date ? ultimaAtividade.getTime() : new Date(ultimaAtividade).getTime();
      const diasInativo = Math.max(
        0,
        Math.floor((agora - tempoUltimaAtividade) / (1000 * 60 * 60 * 24)),
      );
      const inativo30Dias = diasInativo >= 30;

      // 6. Alertas
      const alertas: string[] = [];
      if (notaMedia !== null && notaMedia < 3.5) {
        alertas.push('NOTA_BAIXA');
      }
      if (cancelamentos >= 2) {
        alertas.push('CANCELAMENTOS_ALTOS');
      }
      if (pedidosRecebidos >= 2 && taxaResposta < 50) {
        alertas.push('TAXA_RESPOSTA_BAIXA');
      }
      if (inativo30Dias) {
        alertas.push('INATIVO');
      }
      if (ocorrencias >= 2) {
        alertas.push('OCORRENCIAS');
      }

      resultado.push({
        id: perfilId,
        perfilId,
        usuarioId,
        nomeComercial: forn.nomeComercial,
        cidade: forn.cidade,
        uf: forn.uf,
        statusAprovacao: forn.statusAprovacao,
        notaMedia,
        totalAvaliacoes,
        pedidosRecebidos,
        pedidosRespondidos,
        taxaResposta,
        tempoMedioRespostaMinutos,
        contratacoesAtivas,
        cancelamentos,
        ocorrencias,
        diasInativo,
        inativo30Dias,
        alertas,
      });
    }

    // Filtragem por alerta
    let filtrado = resultado;
    if (filtro.alerta) {
      const alertaFiltro = filtro.alerta.trim().toUpperCase();
      if (alertaFiltro === 'TRUE') {
        filtrado = filtrado.filter((f) => f.alertas.length > 0);
      } else {
        filtrado = filtrado.filter((f) => f.alertas.includes(alertaFiltro));
      }
    }

    // Ordenação
    const ordem = (filtro.ordem || 'alertas').toLowerCase();
    filtrado.sort((a, b) => {
      switch (ordem) {
        case 'pior_nota': {
          if (a.notaMedia === null && b.notaMedia === null) return 0;
          if (a.notaMedia === null) return 1;
          if (b.notaMedia === null) return -1;
          return a.notaMedia - b.notaMedia;
        }
        case 'melhor_nota': {
          if (a.notaMedia === null && b.notaMedia === null) return 0;
          if (a.notaMedia === null) return 1;
          if (b.notaMedia === null) return -1;
          return b.notaMedia - a.notaMedia;
        }
        case 'mais_cancelamentos':
          return b.cancelamentos - a.cancelamentos;
        case 'mais_ocorrencias':
          return b.ocorrencias - a.ocorrencias;
        case 'mais_inativo':
          return b.diasInativo - a.diasInativo;
        case 'menor_taxa_resposta':
          return a.taxaResposta - b.taxaResposta;
        case 'alertas':
        default:
          return b.alertas.length - a.alertas.length;
      }
    });

    const pagina = filtro.pagina || 1;
    const porPagina = filtro.porPagina || 20;
    const total = filtrado.length;
    const inicio = (pagina - 1) * porPagina;
    const dados = filtrado.slice(inicio, inicio + porPagina);

    return {
      dados,
      meta: {
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina) || 1,
      },
    };
  }
}
