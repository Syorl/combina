import { Injectable } from '@nestjs/common';
import { AdminOperacaoRepository } from '../repository/admin-operacao.repository';
import { formatarDecimal } from '../utils/admin-operacao.util';

export type PrioridadeAtencao = 'ALTA' | 'MEDIA' | 'BAIXA';

export interface ItemAtencaoAdmin {
  id: string;
  tipo:
    | 'FORNECEDOR_PENDENTE'
    | 'VERIFICACAO_PENDENTE'
    | 'DENUNCIA_ABERTA'
    | 'OCORRENCIA_ABERTA'
    | 'PAGAMENTO_VENCIDO'
    | 'EVENTO_PROXIMO_PENDENTE'
    | 'REPASSE_A_LIBERAR';
  prioridade: PrioridadeAtencao;
  titulo: string;
  descricao: string;
  prazo: string | null;
  link: string;
  criadoEm: string;
}

export interface AtencaoAdminResultado {
  contadores: {
    fornecedoresAguardando: number;
    verificacoesPendentes: number;
    denunciasAbertas: number;
    ocorrenciasAbertas: number;
    pagamentosVencidos: number;
    eventosComPendencia: number;
    repassesALiberar: number;
    total: number;
  };
  itens: ItemAtencaoAdmin[];
}

@Injectable()
export class AdminAtencaoService {
  constructor(private readonly repo: AdminOperacaoRepository) {}

  async obterPainelAtencao(): Promise<AtencaoAdminResultado> {
    const agora = new Date();
    const agoraMenos48h = new Date(agora.getTime() - 48 * 60 * 60 * 1000);
    const agoraMenos72h = new Date(agora.getTime() - 72 * 60 * 60 * 1000);
    const agoraMais48h = new Date(agora.getTime() + 48 * 60 * 60 * 1000);

    // Executa em lotes controlados para não exceder o limite do pool de conexões pg
    const [
      fornecedores,
      qtdFornecedores,
      verificacoes,
      qtdVerificacoes,
    ] = await Promise.all([
      this.repo.buscarFornecedoresPendentesAtencao(agoraMenos48h),
      this.repo.contarFornecedoresPendentesAtencao(agoraMenos48h),
      this.repo.buscarVerificacoesPendentesAtencao(),
      this.repo.contarVerificacoesPendentesAtencao(),
    ]);

    const [
      denuncias,
      qtdDenuncias,
      ocorrencias,
      qtdOcorrencias,
    ] = await Promise.all([
      this.repo.buscarDenunciasAbertasAtencao(),
      this.repo.contarDenunciasAbertasAtencao(),
      this.repo.buscarOcorrenciasAbertasAtencao(),
      this.repo.contarOcorrenciasAbertasAtencao(),
    ]);

    const [
      pagamentosVencidos,
      qtdPagamentosVencidos,
      eventosProximos,
      qtdEventosProximos,
      repassesALiberar,
    ] = await Promise.all([
      this.repo.buscarContratacoesPagamentosVencidos(agora),
      this.repo.contarContratacoesPagamentosVencidos(agora),
      this.repo.buscarEventosProximosComPendencia(agora, agoraMais48h),
      this.repo.contarEventosProximosComPendencia(agora, agoraMais48h),
      this.repo.buscarContratacoesRepasseALiberar(agora),
    ]);

    const itens: ItemAtencaoAdmin[] = [];

    // 1. Fornecedores aguardando aprovação há mais de 48h
    for (const f of fornecedores) {
      const horas = Math.floor((agora.getTime() - f.criadoEm.getTime()) / (1000 * 60 * 60));
      const prioridade: PrioridadeAtencao = f.criadoEm <= agoraMenos72h ? 'ALTA' : 'MEDIA';
      itens.push({
        id: f.id,
        tipo: 'FORNECEDOR_PENDENTE',
        prioridade,
        titulo: `Fornecedor aguardando aprovação há ${horas}h`,
        descricao: `"${f.nomeComercial}" (${f.cidade}/${f.uf}) aguarda aprovação de cadastro há mais de 48 horas.`,
        prazo: new Date(f.criadoEm.getTime() + 72 * 60 * 60 * 1000).toISOString(),
        link: `/admin/fornecedores?status=PENDENTE`,
        criadoEm: f.criadoEm.toISOString(),
      });
    }

    // 2. Verificações pendentes
    for (const v of verificacoes) {
      const horas = (agora.getTime() - v.criadoEm.getTime()) / (1000 * 60 * 60);
      const prioridade: PrioridadeAtencao = horas > 48 ? 'ALTA' : 'MEDIA';
      itens.push({
        id: v.id,
        tipo: 'VERIFICACAO_PENDENTE',
        prioridade,
        titulo: `Verificação de fornecedor pendente`,
        descricao: `Documentação de "${v.perfilFornecedor?.nomeComercial ?? v.razaoSocial}" aguarda validação de CNPJ e portfólio.`,
        prazo: new Date(v.criadoEm.getTime() + 48 * 60 * 60 * 1000).toISOString(),
        link: `/admin/fila?tipo=VERIFICACAO`,
        criadoEm: v.criadoEm.toISOString(),
      });
    }

    // 3. Denúncias abertas
    for (const d of denuncias) {
      const horas = (agora.getTime() - d.criadoEm.getTime()) / (1000 * 60 * 60);
      const prioridade: PrioridadeAtencao = horas > 24 ? 'ALTA' : 'MEDIA';
      itens.push({
        id: d.id,
        tipo: 'DENUNCIA_ABERTA',
        prioridade,
        titulo: `Denúncia aberta: ${d.motivo}`,
        descricao: `Denúncia aberta por ${d.denunciante?.nome ?? 'usuário'} sobre ${d.alvo.toLowerCase().replace('_', ' ')}.`,
        prazo: new Date(d.criadoEm.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        link: `/admin/denuncias`,
        criadoEm: d.criadoEm.toISOString(),
      });
    }

    // 4. Ocorrências em aberto
    for (const o of ocorrencias) {
      const prioridade: PrioridadeAtencao = o.status === 'ABERTA' ? 'ALTA' : 'MEDIA';
      itens.push({
        id: o.id,
        tipo: 'OCORRENCIA_ABERTA',
        prioridade,
        titulo: `Disputa/Ocorrência: ${o.protocolo}`,
        descricao: `Ocorrência (${o.tipo}) na contratação de "${o.contratacao.perfilFornecedor.nomeComercial}" no evento "${o.contratacao.evento.nome}".`,
        prazo: null,
        link: `/admin/ocorrencias/${o.id}`,
        criadoEm: o.criadoEm.toISOString(),
      });
    }

    // 5. Sinal / Saldo vencido
    for (const c of pagamentosVencidos) {
      const saldoVencido = Number(c.saldoRestante) > 0 && c.saldoVenceEm && c.saldoVenceEm < agora && !c.saldoPagoEm;
      itens.push({
        id: c.id,
        tipo: 'PAGAMENTO_VENCIDO',
        prioridade: 'ALTA',
        titulo: saldoVencido ? 'Saldo restante vencido' : 'Sinal não pago (pré-reserva expirada)',
        descricao: saldoVencido
          ? `Contratação com "${c.perfilFornecedor.nomeComercial}" no evento "${c.evento.nome}" possui saldo de R$ ${formatarDecimal(c.saldoRestante)} vencido.`
          : `Contratação no evento "${c.evento.nome}" expirou o prazo limite de pagamento do sinal.`,
        prazo: (saldoVencido ? c.saldoVenceEm : c.preReservaExpiraEm)?.toISOString() ?? null,
        link: `/admin/contratacoes?busca=${c.id}`,
        criadoEm: c.criadoEm.toISOString(),
      });
    }

    // 6. Eventos em 48 h com pendência
    for (const e of eventosProximos) {
      itens.push({
        id: e.id,
        tipo: 'EVENTO_PROXIMO_PENDENTE',
        prioridade: 'ALTA',
        titulo: `Evento em menos de 48h com pendência crítica`,
        descricao: `"${e.nome}" acontece em breve e possui pendência de pagamento, disputa aberta ou mudança de data não resolvida.`,
        prazo: e.data ? e.data.toISOString() : null,
        link: `/admin/eventos/agenda?de=${e.data?.toISOString().slice(0, 10)}&ate=${e.data?.toISOString().slice(0, 10)}`,
        criadoEm: e.criadoEm.toISOString(),
      });
    }

    // 7. Repasses a liberar hoje
    for (const c of repassesALiberar) {
      const valorTotal = c.pagamentos.reduce((acc, p) => acc + Number(p.valor), 0);
      itens.push({
        id: c.id,
        tipo: 'REPASSE_A_LIBERAR',
        prioridade: 'MEDIA',
        titulo: `Repasse pronto para liberação`,
        descricao: `R$ ${valorTotal.toFixed(2)} referente ao evento "${c.evento.nome}" para o fornecedor "${c.perfilFornecedor.nomeComercial}".`,
        prazo: null,
        link: `/admin/financeiro/movimentos?tipo=REPASSE`,
        criadoEm: c.criadoEm.toISOString(),
      });
    }

    // Ordenação: ALTA > MEDIA > BAIXA, e por data mais recente
    const pesoPrioridade = { ALTA: 3, MEDIA: 2, BAIXA: 1 };
    itens.sort((a, b) => {
      const diffPeso = pesoPrioridade[b.prioridade] - pesoPrioridade[a.prioridade];
      if (diffPeso !== 0) return diffPeso;
      return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
    });

    const contadores = {
      fornecedoresAguardando: qtdFornecedores,
      verificacoesPendentes: qtdVerificacoes,
      denunciasAbertas: qtdDenuncias,
      ocorrenciasAbertas: qtdOcorrencias,
      pagamentosVencidos: qtdPagamentosVencidos,
      eventosComPendencia: qtdEventosProximos,
      repassesALiberar: repassesALiberar.length,
      total:
        qtdFornecedores +
        qtdVerificacoes +
        qtdDenuncias +
        qtdOcorrencias +
        qtdPagamentosVencidos +
        qtdEventosProximos +
        repassesALiberar.length,
    };

    return { contadores, itens };
  }
}
