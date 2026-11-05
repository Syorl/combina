import { Injectable } from '@nestjs/common';
import { AdminOperacaoRepository } from '../repository/admin-operacao.repository';
import { converterPeriodoParaDataInicio } from '../utils/admin-operacao.util';
import type { FiltroContratacoesAdminDto } from '../dto/filtro-contratacoes-admin.dto';
import type { FiltroAgendaAdminDto } from '../dto/filtro-agenda-admin.dto';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';

export type SinalRiscoContratacao =
  | 'SALDO_VENCIDO'
  | 'EVENTO_PROXIMO_PENDENTE'
  | 'OCORRENCIA_ABERTA'
  | 'MUDANCA_DATA_PENDENTE'
  | 'FORNECEDOR_SUSPENSO';

export interface ItemContratacaoAdmin {
  id: string;
  status: string;
  valor: number;
  valorSinal: number;
  saldoRestante: number;
  sinalPagoEm: string | null;
  saldoPagoEm: string | null;
  saldoVenceEm: string | null;
  repassadoEm: string | null;
  criadoEm: string;
  evento: {
    id: string;
    nome: string;
    data: string | null;
    cidade: string | null;
    uf: string | null;
  };
  organizador: {
    id: string;
    nome: string;
    email: string;
  };
  fornecedor: {
    id: string;
    nomeComercial: string;
    usuarioId: string;
    statusAprovacao: string;
    cnpj: string | null;
  };
  riscos: SinalRiscoContratacao[];
}

export interface ItemAgendaEventoAdmin {
  id: string;
  nome: string;
  data: string;
  cidade: string | null;
  uf: string | null;
  organizador: {
    id: string;
    nome: string;
    email: string;
    telefone: string | null;
  };
  totalContratacoesAtivas: number;
  valorTotalContratado: number;
  contratacoes: Array<{
    id: string;
    fornecedor: string;
    valor: number;
    saldoVencido: boolean;
    temOcorrencia: boolean;
  }>;
  alertas: string[];
}

export interface AgendaEventosAdminResultado {
  de: string;
  ate: string;
  totalEventos: number;
  eventos: ItemAgendaEventoAdmin[];
}

@Injectable()
export class AdminContratacoesService {
  constructor(private readonly repo: AdminOperacaoRepository) {}

  calcularRiscos(c: {
    status: string;
    saldoRestante: any;
    saldoVenceEm: Date | null;
    saldoPagoEm: Date | null;
    evento: { data: Date | null };
    perfilFornecedor: { statusAprovacao: string };
    ocorrencias: Array<{ id: string; status: string }>;
    respostasMudanca: Array<{ id: string }>;
  }): SinalRiscoContratacao[] {
    const agora = new Date();
    const em7Dias = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000);
    const riscos: SinalRiscoContratacao[] = [];

    const ehAtiva = c.status === 'ATIVA';

    // 1. SALDO_VENCIDO
    if (
      ehAtiva &&
      Number(c.saldoRestante) > 0 &&
      c.saldoVenceEm &&
      c.saldoVenceEm < agora &&
      !c.saldoPagoEm
    ) {
      riscos.push('SALDO_VENCIDO');
    }

    // 2. OCORRENCIA_ABERTA
    if (c.ocorrencias && c.ocorrencias.length > 0) {
      riscos.push('OCORRENCIA_ABERTA');
    }

    // 3. EVENTO_PROXIMO_PENDENTE
    if (
      ehAtiva &&
      c.evento.data &&
      c.evento.data >= agora &&
      c.evento.data <= em7Dias &&
      (Number(c.saldoRestante) > 0 || c.ocorrencias.length > 0)
    ) {
      riscos.push('EVENTO_PROXIMO_PENDENTE');
    }

    // 4. MUDANCA_DATA_PENDENTE
    if (c.respostasMudanca && c.respostasMudanca.length > 0) {
      riscos.push('MUDANCA_DATA_PENDENTE');
    }

    // 5. FORNECEDOR_SUSPENSO
    if (c.perfilFornecedor.statusAprovacao === 'SUSPENSO') {
      riscos.push('FORNECEDOR_SUSPENSO');
    }

    return riscos;
  }

  async listarContratacoes(dto: FiltroContratacoesAdminDto): Promise<RespostaPaginada<ItemContratacaoAdmin>> {
    const pagina = dto.pagina ?? 1;
    const porPagina = dto.porPagina ?? 20;
    const skip = (pagina - 1) * porPagina;

    const dataInicio = dto.periodo ? converterPeriodoParaDataInicio(dto.periodo).dataInicio : undefined;

    // Se houver filtro por risco, buscamos um bloco maior para calcular em memória e paginar fielmente
    const filtrarPorRisco = !!dto.risco;
    const takeConsulta = filtrarPorRisco ? 200 : porPagina;
    const skipConsulta = filtrarPorRisco ? 0 : skip;

    const { dados, total: totalBanco } = await this.repo.listarContratacoesAdmin({
      status: dto.status,
      dataInicio,
      busca: dto.busca,
      skip: skipConsulta,
      take: takeConsulta,
    });

    const itensMapeados: ItemContratacaoAdmin[] = dados.map((c) => {
      const riscos = this.calcularRiscos(c);

      return {
        id: c.id,
        status: c.status,
        valor: Number(Number(c.valor).toFixed(2)),
        valorSinal: Number(Number(c.valorSinal).toFixed(2)),
        saldoRestante: Number(Number(c.saldoRestante).toFixed(2)),
        sinalPagoEm: c.sinalPagoEm ? c.sinalPagoEm.toISOString() : null,
        saldoPagoEm: c.saldoPagoEm ? c.saldoPagoEm.toISOString() : null,
        saldoVenceEm: c.saldoVenceEm ? c.saldoVenceEm.toISOString() : null,
        repassadoEm: c.repassadoEm ? c.repassadoEm.toISOString() : null,
        criadoEm: c.criadoEm.toISOString(),
        evento: {
          id: c.evento.id,
          nome: c.evento.nome,
          data: c.evento.data ? c.evento.data.toISOString() : null,
          cidade: c.evento.cidade,
          uf: c.evento.uf,
        },
        organizador: {
          id: c.evento.organizador.id,
          nome: c.evento.organizador.nome,
          email: c.evento.organizador.email,
        },
        fornecedor: {
          id: c.perfilFornecedor.id,
          nomeComercial: c.perfilFornecedor.nomeComercial,
          usuarioId: c.perfilFornecedor.usuarioId,
          statusAprovacao: c.perfilFornecedor.statusAprovacao,
          cnpj: c.perfilFornecedor.verificacao?.cnpj ?? null,
        },
        riscos,
      };
    });

    let filtrados = itensMapeados;
    if (dto.risco) {
      const riscoAlvo = dto.risco.trim().toUpperCase();
      if (riscoAlvo === 'QUALQUER_RISCO' || riscoAlvo === 'TODOS') {
        filtrados = filtrados.filter((item) => item.riscos.length > 0);
      } else {
        filtrados = filtrados.filter((item) => item.riscos.includes(riscoAlvo as SinalRiscoContratacao));
      }
    }

    const totalFinal = filtrarPorRisco ? filtrados.length : totalBanco;
    const itensPaginados = filtrarPorRisco ? filtrados.slice(skip, skip + porPagina) : filtrados;

    return {
      dados: itensPaginados,
      total: totalFinal,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(totalFinal / porPagina) || 1,
    };
  }

  async obterAgendaEventos(dto: FiltroAgendaAdminDto): Promise<AgendaEventosAdminResultado> {
    const hoje = new Date();
    hoje.setUTCHours(0, 0, 0, 0);

    const de = dto.de ? new Date(dto.de) : hoje;
    const ate = dto.ate
      ? new Date(dto.ate)
      : new Date(de.getTime() + 7 * 24 * 60 * 60 * 1000);

    const eventos = await this.repo.buscarEventosAgenda(de, ate);
    const agora = new Date();

    const itensAgenda: ItemAgendaEventoAdmin[] = eventos.map((e) => {
      let valorTotal = 0;
      const alertas: string[] = [];

      const contratacoesFormatadas = e.contratacoes.map((c) => {
        const valor = Number(c.valor);
        valorTotal += valor;

        const saldoVencido = Number(c.saldoRestante) > 0 && c.saldoVenceEm && c.saldoVenceEm < agora && !c.saldoPagoEm;
        const temOcorrencia = c.ocorrencias && c.ocorrencias.length > 0;

        if (saldoVencido) {
          alertas.push(`Saldo pendente vencido com "${c.perfilFornecedor.nomeComercial}"`);
        }
        if (temOcorrencia) {
          alertas.push(`Disputa aberta com "${c.perfilFornecedor.nomeComercial}"`);
        }
        if (c.perfilFornecedor.statusAprovacao === 'SUSPENSO') {
          alertas.push(`Fornecedor "${c.perfilFornecedor.nomeComercial}" está suspenso`);
        }

        return {
          id: c.id,
          fornecedor: c.perfilFornecedor.nomeComercial,
          valor,
          saldoVencido: !!saldoVencido,
          temOcorrencia,
        };
      });

      return {
        id: e.id,
        nome: e.nome,
        data: e.data ? e.data.toISOString() : '',
        cidade: e.cidade,
        uf: e.uf,
        organizador: {
          id: e.organizador.id,
          nome: e.organizador.nome,
          email: e.organizador.email,
          telefone: e.organizador.telefone ?? null,
        },
        totalContratacoesAtivas: e.contratacoes.length,
        valorTotalContratado: Number(valorTotal.toFixed(2)),
        contratacoes: contratacoesFormatadas,
        alertas,
      };
    });

    return {
      de: de.toISOString(),
      ate: ate.toISOString(),
      totalEventos: itensAgenda.length,
      eventos: itensAgenda,
    };
  }
}
