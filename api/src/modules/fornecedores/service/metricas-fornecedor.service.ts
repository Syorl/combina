import { Injectable, NotFoundException } from '@nestjs/common';
import {
  PapelAvaliacao,
  PapelCancelamento,
  Prisma,
  StatusContratacao,
  StatusProposta,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../repository/fornecedores.repository';

export interface PontoSerieFornecedor {
  data: string;
  visitas: number;
  pedidos: number;
  propostasAceitas: number;
  faturamento: string;
}

export interface MetricasFornecedorResultado {
  periodo: string;
  periodoDias: number;
  visitas: number;
  pedidosRecebidos: number;
  taxaResposta: number;
  tempoMedioResposta: number;
  tempoMedioRespostaMinutos: number;
  propostasAceitas: number;
  faturamento: string;
  notaMedia: number | null;
  series: PontoSerieFornecedor[];

  // Campos mantidos para retrocompatibilidade
  visualizacoes: number;
  conversaoContratacao: number;
  totalContratacoes: number;
  cancelamentosPeloFornecedor: number;
  seloExcelencia: boolean;
}

@Injectable()
export class MetricasFornecedorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fornecedoresRepo: FornecedoresRepository,
  ) {}

  async registrarVisita(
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

    await Promise.all([
      this.prisma.visitaLoja.upsert({
        where: {
          perfilFornecedorId_dia: {
            perfilFornecedorId: perfilId,
            dia: hoje,
          },
        },
        update: {
          total: { increment: 1 },
        },
        create: {
          perfilFornecedorId: perfilId,
          dia: hoje,
          total: 1,
        },
      }),
      this.prisma.visualizacaoFornecedorDiaria.upsert({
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
      }),
    ]);

    return { sucesso: true };
  }

  // Alias para retrocompatibilidade
  async registrarVisualizacao(
    perfilId: string,
    usuarioIdLogado?: string,
  ): Promise<{ sucesso: boolean; ignorado?: boolean; motivo?: string }> {
    return this.registrarVisita(perfilId, usuarioIdLogado);
  }

  async obterMetricas(
    usuarioId: string,
    periodoParam: string | number = '30d',
  ): Promise<MetricasFornecedorResultado> {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    let dias = 30;
    let agrupamento: 'dia' | 'mes' = 'dia';
    let rotuloPeriodo = '30d';

    if (typeof periodoParam === 'number') {
      dias = periodoParam;
      rotuloPeriodo = `${dias}d`;
      if (dias >= 360) {
        agrupamento = 'mes';
        rotuloPeriodo = '12m';
      }
    } else if (typeof periodoParam === 'string') {
      const normalizado = periodoParam.trim().toLowerCase();
      if (normalizado === '90d') {
        dias = 90;
        rotuloPeriodo = '90d';
        agrupamento = 'dia';
      } else if (normalizado === '12m' || normalizado === '365d') {
        dias = 365;
        rotuloPeriodo = '12m';
        agrupamento = 'mes';
      } else if (normalizado === '180d') {
        dias = 180;
        rotuloPeriodo = '180d';
        agrupamento = 'dia';
      } else if (/^\d+$/.test(normalizado)) {
        dias = Number(normalizado);
        rotuloPeriodo = `${dias}d`;
        if (dias >= 360) {
          agrupamento = 'mes';
          rotuloPeriodo = '12m';
        }
      } else {
        dias = 30;
        rotuloPeriodo = '30d';
        agrupamento = 'dia';
      }
    }

    const dataInicio = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

    const [
      aggVisitas,
      aggVisualizacoes,
      visitasRegistros,
      solicitacoes,
      propostasAceitas,
      contratacoes,
      avaliacoesAgg,
      cancelamentosCount,
    ] = await Promise.all([
      this.prisma.visitaLoja.aggregate({
        where: {
          perfilFornecedorId: perfil.id,
          dia: { gte: dataInicio },
        },
        _sum: { total: true },
      }),
      this.prisma.visualizacaoFornecedorDiaria.aggregate({
        where: {
          perfilFornecedorId: perfil.id,
          data: { gte: dataInicio },
        },
        _sum: { quantidade: true },
      }),
      this.prisma.visitaLoja.findMany({
        where: {
          perfilFornecedorId: perfil.id,
          dia: { gte: dataInicio },
        },
        orderBy: { dia: 'asc' },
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
      this.prisma.proposta.findMany({
        where: {
          solicitacao: { perfilFornecedorId: perfil.id },
          status: StatusProposta.ACEITA,
          criadoEm: { gte: dataInicio },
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

    let totalVisitas = aggVisitas._sum.total ?? 0;
    if (totalVisitas === 0 && (aggVisualizacoes._sum.quantidade ?? 0) > 0) {
      totalVisitas = aggVisualizacoes._sum.quantidade ?? 0;
    }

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

    const faturamentoDecimal = contratacoes.reduce(
      (acc, c) => acc.plus(c.valor),
      new Prisma.Decimal(0),
    );
    const faturamento = faturamentoDecimal.toFixed(2);

    const notaMedia =
      avaliacoesAgg._avg.nota !== null ? Number(avaliacoesAgg._avg.nota.toFixed(1)) : null;

    const atendeSeloExcelencia =
      notaMedia !== null &&
      notaMedia >= 4.8 &&
      taxaResposta >= 90 &&
      tempoMedioRespostaMinutos <= 120 &&
      cancelamentosCount === 0 &&
      totalContratacoes >= 10;

    // Montagem das séries
    const formatarChave = (d: Date): string => {
      const ano = d.getUTCFullYear();
      const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
      if (agrupamento === 'mes') {
        return `${ano}-${mes}`;
      }
      const dia = String(d.getUTCDate()).padStart(2, '0');
      return `${ano}-${mes}-${dia}`;
    };

    const mapaSeries = new Map<
      string,
      {
        data: string;
        visitas: number;
        pedidos: number;
        propostasAceitas: number;
        faturamento: Prisma.Decimal;
      }
    >();

    const obterOuCriarPonto = (chave: string) => {
      let ponto = mapaSeries.get(chave);
      if (!ponto) {
        ponto = {
          data: chave,
          visitas: 0,
          pedidos: 0,
          propostasAceitas: 0,
          faturamento: new Prisma.Decimal(0),
        };
        mapaSeries.set(chave, ponto);
      }
      return ponto;
    };

    for (const v of visitasRegistros) {
      const chave = formatarChave(v.dia);
      obterOuCriarPonto(chave).visitas += v.total;
    }

    for (const s of solicitacoes) {
      const chave = formatarChave(s.criadoEm);
      obterOuCriarPonto(chave).pedidos += 1;
    }

    for (const p of propostasAceitas) {
      const chave = formatarChave(p.criadoEm);
      obterOuCriarPonto(chave).propostasAceitas += 1;
    }

    for (const c of contratacoes) {
      const chave = formatarChave(c.criadoEm);
      const ponto = obterOuCriarPonto(chave);
      ponto.faturamento = ponto.faturamento.plus(c.valor);
    }

    const series: PontoSerieFornecedor[] = Array.from(mapaSeries.values())
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((p) => ({
        data: p.data,
        visitas: p.visitas,
        pedidos: p.pedidos,
        propostasAceitas: p.propostasAceitas,
        faturamento: p.faturamento.toFixed(2),
      }));

    return {
      periodo: rotuloPeriodo,
      periodoDias: dias,
      visitas: totalVisitas,
      pedidosRecebidos,
      taxaResposta,
      tempoMedioResposta: tempoMedioRespostaMinutos,
      tempoMedioRespostaMinutos,
      propostasAceitas: propostasAceitas.length,
      faturamento,
      notaMedia,
      series,

      visualizacoes: totalVisitas,
      conversaoContratacao,
      totalContratacoes,
      cancelamentosPeloFornecedor: cancelamentosCount,
      seloExcelencia: atendeSeloExcelencia,
    };
  }
}
