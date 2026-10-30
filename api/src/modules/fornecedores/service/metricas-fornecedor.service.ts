import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PapelAvaliacao,
  PapelCancelamento,
  StatusContratacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../repository/fornecedores.repository';

export interface MetricasFornecedorResultado {
  periodoDias: number;
  visualizacoes: number;
  pedidosRecebidos: number;
  taxaResposta: number;
  tempoMedioRespostaMinutos: number;
  conversaoContratacao: number;
  totalContratacoes: number;
  notaMedia: number | null;
  cancelamentosPeloFornecedor: number;
  seloExcelencia: boolean;
}

@Injectable()
export class MetricasFornecedorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fornecedoresRepo: FornecedoresRepository,
  ) {}

  async registrarVisualizacao(
    perfilId: string,
    usuarioIdLogado?: string,
  ): Promise<{ sucesso: boolean; ignorado?: boolean; motivo?: string }> {
    const perfil = await this.fornecedoresRepo.buscarPorId(perfilId);
    if (!perfil) {
      throw new NotFoundException('Fornecedor não encontrado');
    }

    if (usuarioIdLogado && perfil.usuarioId === usuarioIdLogado) {
      return { sucesso: false, ignorado: true, motivo: 'proprio_dono' };
    }

    const hoje = new Date();
    hoje.setUTCHours(0, 0, 0, 0);

    await this.prisma.visualizacaoFornecedorDiaria.upsert({
      where: {
        perfilFornecedorId_data: {
          perfilFornecedorId: perfilId,
          data: hoje,
        },
      },
      update: {
        quantidade: { increment: 1 },
      },
      create: {
        perfilFornecedorId: perfilId,
        data: hoje,
        quantidade: 1,
      },
    });

    return { sucesso: true };
  }

  async obterMetricas(usuarioId: string, dias = 90): Promise<MetricasFornecedorResultado> {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const dataInicio = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

    const [aggVisualizacoes, solicitacoes, contratacoes, avaliacoesAgg, cancelamentosCount] =
      await Promise.all([
        this.prisma.visualizacaoFornecedorDiaria.aggregate({
          where: {
            perfilFornecedorId: perfil.id,
            data: { gte: dataInicio },
          },
          _sum: { quantidade: true },
        }),
        this.prisma.solicitacao.findMany({
          where: {
            perfilFornecedorId: perfil.id,
            criadoEm: { gte: dataInicio },
          },
          include: {
            propostas: {
              orderBy: { criadoEm: 'asc' },
              take: 1,
            },
            mensagens: {
              where: { autorId: usuarioId },
              orderBy: { criadoEm: 'asc' },
              take: 1,
            },
          },
        }),
        this.prisma.contratacao.findMany({
          where: {
            perfilFornecedorId: perfil.id,
            criadoEm: { gte: dataInicio },
            status: StatusContratacao.ATIVA,
          },
        }),
        this.prisma.avaliacao.aggregate({
          where: {
            contratacao: { perfilFornecedorId: perfil.id },
            autor: PapelAvaliacao.ORGANIZADOR,
            revelada: true,
            ocultadaEm: null,
          },
          _avg: { nota: true },
        }),
        this.prisma.contratacao.count({
          where: {
            perfilFornecedorId: perfil.id,
            status: StatusContratacao.CANCELADA,
            canceladoPor: PapelCancelamento.FORNECEDOR,
            canceladaEm: { gte: dataInicio },
          },
        }),
      ]);

    const totalVisualizacoes = aggVisualizacoes._sum.quantidade ?? 0;
    const pedidosRecebidos = solicitacoes.length;

    let respondidasCount = 0;
    const temposRespostaMinutos: number[] = [];

    for (const s of solicitacoes) {
      const primeiraProposta = s.propostas[0];
      const primeiraMensagem = s.mensagens[0];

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
        respondidasCount++;
        const deltaMs = dataResposta.getTime() - s.criadoEm.getTime();
        temposRespostaMinutos.push(Math.max(0, Math.round(deltaMs / (1000 * 60))));
      }
    }

    const taxaResposta =
      pedidosRecebidos > 0 ? Number(((respondidasCount / pedidosRecebidos) * 100).toFixed(1)) : 100;

    const tempoMedioRespostaMinutos =
      temposRespostaMinutos.length > 0
        ? Math.round(temposRespostaMinutos.reduce((a, b) => a + b, 0) / temposRespostaMinutos.length)
        : 0;

    const totalContratacoes = contratacoes.length;
    const conversaoContratacao =
      pedidosRecebidos > 0 ? Number(((totalContratacoes / pedidosRecebidos) * 100).toFixed(1)) : 0;

    const notaMedia =
      avaliacoesAgg._avg.nota !== null ? Number(avaliacoesAgg._avg.nota.toFixed(1)) : null;

    const atendeSeloExcelencia =
      notaMedia !== null &&
      notaMedia >= 4.8 &&
      taxaResposta >= 90 &&
      tempoMedioRespostaMinutos <= 120 &&
      cancelamentosCount === 0 &&
      totalContratacoes >= 10;

    return {
      periodoDias: dias,
      visualizacoes: totalVisualizacoes,
      pedidosRecebidos,
      taxaResposta,
      tempoMedioRespostaMinutos,
      conversaoContratacao,
      totalContratacoes,
      notaMedia,
      cancelamentosPeloFornecedor: cancelamentosCount,
      seloExcelencia: atendeSeloExcelencia,
    };
  }
}
