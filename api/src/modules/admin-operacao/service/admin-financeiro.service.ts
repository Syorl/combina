import { Injectable } from '@nestjs/common';
import { AdminOperacaoRepository } from '../repository/admin-operacao.repository';
import { converterPeriodoParaDataInicio, formatarDecimal } from '../utils/admin-operacao.util';
import type { FiltroMovimentosDto } from '../dto/filtro-movimentos.dto';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';

export interface PontoSerieFinanceiro {
  data: string;
  liberado: number;
  reembolsado: number;
}

export interface ResumoFinanceiroAdminResultado {
  periodo: string;
  totais: {
    emCustodia: number;
    aLiberar: number;
    liberado: number;
    reembolsado: number;
    creditosEmitidos: number;
    creditosUsados: number;
    multas: number;
    taxaPlataforma: number;
  };
  series: PontoSerieFinanceiro[];
}

export interface ItemMovimentoFinanceiro {
  id: string;
  data: string;
  contratacaoId: string;
  tipo: string;
  valor: number;
  status: string;
  forma: string | null;
  recibo: string | null;
  evento: {
    id: string;
    nome: string;
    data: string | null;
  };
  organizador: {
    id: string;
    nome: string;
    email: string;
  };
  fornecedor: {
    id: string;
    nomeComercial: string;
  };
}

@Injectable()
export class AdminFinanceiroService {
  constructor(private readonly repo: AdminOperacaoRepository) {}

  async obterResumoFinanceiro(periodoParam?: string): Promise<ResumoFinanceiroAdminResultado> {
    const { dataInicio, rotulo, agrupamento } = converterPeriodoParaDataInicio(periodoParam);
    const agora = new Date();

    const [
      emCustodiaDec,
      liberadoDec,
      reembolsadoDec,
      creditosEmitidosDec,
      creditosUsadosDec,
      multasDec,
      contratacoesALiberar,
      pagamentosSeries,
    ] = await Promise.all([
      this.repo.obterTotaisCustodia(),
      this.repo.obterTotaisLiberadosNoPeriodo(dataInicio),
      this.repo.obterTotaisReembolsadosNoPeriodo(dataInicio),
      this.repo.obterCreditosEmitidosNoPeriodo(dataInicio),
      this.repo.obterCreditosUsadosNoPeriodo(dataInicio),
      this.repo.obterMultasCancelamentoNoPeriodo(dataInicio),
      this.repo.buscarContratacoesRepasseALiberar(agora),
      this.repo.listarPagamentosParaSeries(dataInicio),
    ]);

    // Soma do valor total pronto a liberar
    let totalALiberar = 0;
    for (const c of contratacoesALiberar) {
      for (const p of c.pagamentos) {
        totalALiberar += Number(p.valor);
      }
    }

    // Monta séries temporais agrupadas por dia ou por mês
    const mapaSeries = new Map<string, { liberado: number; reembolsado: number }>();

    for (const p of pagamentosSeries) {
      const dataRef = p.repassadoEm ?? p.criadoEm;
      const chave = agrupamento === 'mes'
        ? dataRef.toISOString().slice(0, 7) // YYYY-MM
        : dataRef.toISOString().slice(0, 10); // YYYY-MM-DD

      const atual = mapaSeries.get(chave) ?? { liberado: 0, reembolsado: 0 };
      if (p.repassadoEm) {
        atual.liberado += Number(p.valor);
      }
      if (p.status === 'REEMBOLSADO') {
        atual.reembolsado += Number(p.valor);
      }
      mapaSeries.set(chave, atual);
    }

    const series: PontoSerieFinanceiro[] = Array.from(mapaSeries.entries())
      .map(([data, valores]) => ({
        data,
        liberado: Number(valores.liberado.toFixed(2)),
        reembolsado: Number(valores.reembolsado.toFixed(2)),
      }))
      .sort((a, b) => a.data.localeCompare(b.data));

    return {
      periodo: rotulo,
      totais: {
        emCustodia: Number(Number(emCustodiaDec).toFixed(2)),
        aLiberar: Number(totalALiberar.toFixed(2)),
        liberado: Number(Number(liberadoDec).toFixed(2)),
        reembolsado: Number(Number(reembolsadoDec).toFixed(2)),
        creditosEmitidos: Number(Number(creditosEmitidosDec).toFixed(2)),
        creditosUsados: Number(Number(creditosUsadosDec).toFixed(2)),
        multas: Number(Number(multasDec).toFixed(2)),
        taxaPlataforma: 0, // Sem taxa no momento conforme regra
      },
      series,
    };
  }

  async listarMovimentos(dto: FiltroMovimentosDto): Promise<RespostaPaginada<ItemMovimentoFinanceiro>> {
    const pagina = dto.pagina ?? 1;
    const porPagina = dto.porPagina ?? 20;
    const skip = (pagina - 1) * porPagina;

    const dataInicio = dto.periodo ? converterPeriodoParaDataInicio(dto.periodo).dataInicio : undefined;

    const { dados, total } = await this.repo.listarMovimentos({
      tipo: dto.tipo,
      status: dto.status,
      dataInicio,
      busca: dto.busca,
      skip,
      take: porPagina,
    });

    const itens: ItemMovimentoFinanceiro[] = dados.map((p) => {
      // Determina tipo amigável: se repassadoEm existe -> REPASSE, se sinalPagoEm -> SINAL/SALDO
      let tipoMovimento = p.tipo.toString();
      if (p.repassadoEm) {
        tipoMovimento = 'REPASSE';
      } else if (p.status === 'REEMBOLSADO') {
        tipoMovimento = 'REEMBOLSO';
      }

      return {
        id: p.id,
        data: (p.repassadoEm ?? p.criadoEm).toISOString(),
        contratacaoId: p.contratacaoId,
        tipo: tipoMovimento,
        valor: Number(Number(p.valor).toFixed(2)),
        status: p.status,
        forma: p.forma ?? null,
        recibo: p.recibo ?? null,
        evento: {
          id: p.contratacao.evento.id,
          nome: p.contratacao.evento.nome,
          data: p.contratacao.evento.data ? p.contratacao.evento.data.toISOString() : null,
        },
        organizador: {
          id: p.contratacao.evento.organizador.id,
          nome: p.contratacao.evento.organizador.nome,
          email: p.contratacao.evento.organizador.email,
        },
        fornecedor: {
          id: p.contratacao.perfilFornecedor.id,
          nomeComercial: p.contratacao.perfilFornecedor.nomeComercial,
        },
      };
    });

    return {
      dados: itens,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }
}
