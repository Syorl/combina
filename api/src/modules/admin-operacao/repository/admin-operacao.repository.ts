import { Injectable } from '@nestjs/common';
import {
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusMudancaData,
  StatusOcorrencia,
  StatusPagamento,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { adicionarDiasUteis } from '../utils/admin-operacao.util';

@Injectable()
export class AdminOperacaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // 1. ATENÇÃO
  // ==========================================

  async buscarFornecedoresPendentesAtencao(agoraMenos48h: Date) {
    return this.prisma.perfilFornecedor.findMany({
      where: {
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        criadoEm: { lte: agoraMenos48h },
      },
      include: {
        usuario: { select: { id: true, nome: true, email: true } },
      },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  }

  async contarFornecedoresPendentesAtencao(agoraMenos48h: Date) {
    return this.prisma.perfilFornecedor.count({
      where: {
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        criadoEm: { lte: agoraMenos48h },
      },
    });
  }

  async buscarVerificacoesPendentesAtencao() {
    return this.prisma.verificacaoFornecedor.findMany({
      where: { status: 'PENDENTE' },
      include: {
        perfilFornecedor: { select: { id: true, nomeComercial: true, cidade: true, uf: true } },
      },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  }

  async contarVerificacoesPendentesAtencao() {
    return this.prisma.verificacaoFornecedor.count({
      where: { status: 'PENDENTE' },
    });
  }

  async buscarDenunciasAbertasAtencao() {
    return this.prisma.denuncia.findMany({
      where: { status: StatusDenuncia.ABERTA },
      include: {
        denunciante: { select: { id: true, nome: true, email: true } },
      },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  }

  async contarDenunciasAbertasAtencao() {
    return this.prisma.denuncia.count({
      where: { status: StatusDenuncia.ABERTA },
    });
  }

  async buscarOcorrenciasAbertasAtencao() {
    return this.prisma.ocorrencia.findMany({
      where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
      include: {
        contratacao: {
          select: {
            id: true,
            evento: { select: { id: true, nome: true } },
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
          },
        },
      },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  }

  async contarOcorrenciasAbertasAtencao() {
    return this.prisma.ocorrencia.count({
      where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
    });
  }

  async buscarContratacoesPagamentosVencidos(agora: Date) {
    return this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.ATIVA,
        OR: [
          {
            saldoRestante: { gt: 0 },
            saldoVenceEm: { lt: agora },
            saldoPagoEm: null,
          },
          {
            preReservaExpiraEm: { lt: agora },
            sinalPagoEm: null,
          },
        ],
      },
      include: {
        evento: { select: { id: true, nome: true, data: true } },
        perfilFornecedor: { select: { id: true, nomeComercial: true } },
      },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  }

  async contarContratacoesPagamentosVencidos(agora: Date) {
    return this.prisma.contratacao.count({
      where: {
        status: StatusContratacao.ATIVA,
        OR: [
          {
            saldoRestante: { gt: 0 },
            saldoVenceEm: { lt: agora },
            saldoPagoEm: null,
          },
          {
            preReservaExpiraEm: { lt: agora },
            sinalPagoEm: null,
          },
        ],
      },
    });
  }

  async buscarEventosProximosComPendencia(agora: Date, agoraMais48h: Date) {
    return this.prisma.evento.findMany({
      where: {
        status: StatusEvento.ATIVO,
        data: { gte: agora, lte: agoraMais48h },
        OR: [
          {
            contratacoes: {
              some: {
                status: StatusContratacao.ATIVA,
                OR: [
                  { saldoRestante: { gt: 0 }, saldoPagoEm: null },
                  { ocorrencias: { some: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } } } },
                ],
              },
            },
          },
          {
            solicitacoesMudanca: {
              some: { status: StatusMudancaData.PENDENTE },
            },
          },
        ],
      },
      include: {
        organizador: { select: { id: true, nome: true, email: true } },
        contratacoes: {
          where: { status: StatusContratacao.ATIVA },
          include: {
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
            ocorrencias: { where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } } },
          },
        },
        solicitacoesMudanca: { where: { status: StatusMudancaData.PENDENTE } },
      },
      orderBy: { data: 'asc' },
      take: 20,
    });
  }

  async contarEventosProximosComPendencia(agora: Date, agoraMais48h: Date) {
    return this.prisma.evento.count({
      where: {
        status: StatusEvento.ATIVO,
        data: { gte: agora, lte: agoraMais48h },
        OR: [
          {
            contratacoes: {
              some: {
                status: StatusContratacao.ATIVA,
                OR: [
                  { saldoRestante: { gt: 0 }, saldoPagoEm: null },
                  { ocorrencias: { some: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } } } },
                ],
              },
            },
          },
          {
            solicitacoesMudanca: {
              some: { status: StatusMudancaData.PENDENTE },
            },
          },
        ],
      },
    });
  }

  async buscarContratacoesRepasseALiberar(agora: Date) {
    // Eventos realizados que tenham pagamentos em custódia/pagos ainda não repassados e sem ocorrência aberta
    const candidatas = await this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.ATIVA,
        repassadoEm: null,
        evento: { data: { lte: agora } },
        pagamentos: {
          some: {
            status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] },
            repassadoEm: null,
          },
        },
        ocorrencias: {
          none: {
            status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] },
          },
        },
      },
      include: {
        evento: { select: { id: true, nome: true, data: true } },
        perfilFornecedor: { select: { id: true, nomeComercial: true } },
        pagamentos: {
          where: {
            status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] },
            repassadoEm: null,
          },
        },
      },
      orderBy: { criadoEm: 'asc' },
    });

    // Filtra apenas aquelas cuja data de liberação (dataEvento + 2 dias úteis) já chegou
    return candidatas.filter((c) => {
      if (!c.evento.data) return false;
      const dataLiberacao = adicionarDiasUteis(c.evento.data, 2);
      return agora >= dataLiberacao;
    });
  }

  // ==========================================
  // 2. FINANCEIRO RESUMO E MOVIMENTOS
  // ==========================================

  async obterTotaisCustodia() {
    const res = await this.prisma.pagamento.aggregate({
      where: {
        status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] },
        repassadoEm: null,
        contratacao: { status: StatusContratacao.ATIVA },
      },
      _sum: { valor: true },
    });
    return res._sum.valor ?? new Prisma.Decimal(0);
  }

  async obterTotaisLiberadosNoPeriodo(dataInicio: Date) {
    const res = await this.prisma.pagamento.aggregate({
      where: {
        repassadoEm: { gte: dataInicio },
        status: { in: [StatusPagamento.REPASSADO, StatusPagamento.PAGO] },
      },
      _sum: { valor: true },
    });
    return res._sum.valor ?? new Prisma.Decimal(0);
  }

  async obterTotaisReembolsadosNoPeriodo(dataInicio: Date) {
    const res = await this.prisma.pagamento.aggregate({
      where: {
        status: StatusPagamento.REEMBOLSADO,
        criadoEm: { gte: dataInicio },
      },
      _sum: { valor: true },
    });
    return res._sum.valor ?? new Prisma.Decimal(0);
  }

  async obterCreditosEmitidosNoPeriodo(dataInicio: Date) {
    const res = await this.prisma.creditoOrganizador.aggregate({
      where: { criadoEm: { gte: dataInicio } },
      _sum: { valor: true },
    });
    return res._sum.valor ?? new Prisma.Decimal(0);
  }

  async obterCreditosUsadosNoPeriodo(dataInicio: Date) {
    const res = await this.prisma.contratacao.aggregate({
      where: {
        criadoEm: { gte: dataInicio },
        creditoUsado: { gt: 0 },
      },
      _sum: { creditoUsado: true },
    });
    return res._sum.creditoUsado ?? new Prisma.Decimal(0);
  }

  async obterMultasCancelamentoNoPeriodo(dataInicio: Date) {
    // Contratações canceladas com sinal retido ou multa calculada
    const canceladas = await this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.CANCELADA,
        canceladaEm: { gte: dataInicio },
      },
      include: {
        pagamentos: {
          where: { status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] } },
        },
      },
    });

    let totalMultas = new Prisma.Decimal(0);
    for (const c of canceladas) {
      if (c.canceladoPor === 'ORGANIZADOR') {
        // Retenção aplicada (ex.: 50% de sinal ou total do sinal se menos de 7 dias)
        const pago = c.pagamentos.reduce((acc, p) => acc.plus(p.valor), new Prisma.Decimal(0));
        if (pago.gt(0)) {
          totalMultas = totalMultas.plus(pago.mul(0.5));
        }
      }
    }
    return totalMultas;
  }

  async listarPagamentosParaSeries(dataInicio: Date) {
    return this.prisma.pagamento.findMany({
      where: {
        OR: [
          { repassadoEm: { gte: dataInicio } },
          { status: StatusPagamento.REEMBOLSADO, criadoEm: { gte: dataInicio } },
          { status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] }, criadoEm: { gte: dataInicio } },
        ],
      },
      select: {
        valor: true,
        status: true,
        repassadoEm: true,
        criadoEm: true,
      },
      orderBy: { criadoEm: 'asc' },
    });
  }

  async listarMovimentos(filtros: {
    tipo?: string;
    status?: string;
    dataInicio?: Date;
    busca?: string;
    skip: number;
    take: number;
  }) {
    const where: Prisma.PagamentoWhereInput = {};

    if (filtros.dataInicio) {
      where.criadoEm = { gte: filtros.dataInicio };
    }

    if (filtros.status) {
      where.status = filtros.status as StatusPagamento;
    }

    if (filtros.busca && filtros.busca.trim().length > 0) {
      const termo = filtros.busca.trim();
      where.OR = [
        { recibo: { contains: termo, mode: 'insensitive' } },
        { contratacao: { evento: { nome: { contains: termo, mode: 'insensitive' } } } },
        { contratacao: { evento: { organizador: { nome: { contains: termo, mode: 'insensitive' } } } } },
        { contratacao: { evento: { organizador: { email: { contains: termo, mode: 'insensitive' } } } } },
        { contratacao: { perfilFornecedor: { nomeComercial: { contains: termo, mode: 'insensitive' } } } },
      ];
    }

    const [dados, total] = await Promise.all([
      this.prisma.pagamento.findMany({
        where,
        include: {
          contratacao: {
            include: {
              evento: {
                select: {
                  id: true,
                  nome: true,
                  data: true,
                  organizador: { select: { id: true, nome: true, email: true } },
                },
              },
              perfilFornecedor: { select: { id: true, nomeComercial: true } },
            },
          },
        },
        orderBy: { criadoEm: 'desc' },
        skip: filtros.skip,
        take: filtros.take,
      }),
      this.prisma.pagamento.count({ where }),
    ]);

    return { dados, total };
  }

  // ==========================================
  // 3. CONTRATAÇÕES E RISCOS
  // ==========================================

  async listarContratacoesAdmin(filtros: {
    status?: StatusContratacao;
    dataInicio?: Date;
    busca?: string;
    skip: number;
    take: number;
  }) {
    const where: Prisma.ContratacaoWhereInput = {};

    if (filtros.status) {
      where.status = filtros.status;
    }

    if (filtros.dataInicio) {
      where.criadoEm = { gte: filtros.dataInicio };
    }

    if (filtros.busca && filtros.busca.trim().length > 0) {
      const termo = filtros.busca.trim();
      const ehUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(termo);
      where.OR = [
        ...(ehUuid ? [{ id: termo }] : []),
        { evento: { nome: { contains: termo, mode: 'insensitive' } } },
        { evento: { organizador: { nome: { contains: termo, mode: 'insensitive' } } } },
        { evento: { organizador: { email: { contains: termo, mode: 'insensitive' } } } },
        { perfilFornecedor: { nomeComercial: { contains: termo, mode: 'insensitive' } } },
      ];
    }

    const [dados, total] = await Promise.all([
      this.prisma.contratacao.findMany({
        where,
        include: {
          evento: {
            select: {
              id: true,
              nome: true,
              data: true,
              cidade: true,
              uf: true,
              organizador: { select: { id: true, nome: true, email: true } },
            },
          },
          perfilFornecedor: {
            select: {
              id: true,
              nomeComercial: true,
              usuarioId: true,
              statusAprovacao: true,
              verificacao: { select: { cnpj: true } },
            },
          },
          ocorrencias: {
            where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
            select: { id: true, status: true, tipo: true },
          },
          respostasMudanca: {
            where: { solicitacaoMudanca: { status: StatusMudancaData.PENDENTE } },
            select: { id: true, solicitacaoMudanca: { select: { id: true, status: true } } },
          },
        },
        orderBy: { criadoEm: 'desc' },
        skip: filtros.skip,
        take: filtros.take,
      }),
      this.prisma.contratacao.count({ where }),
    ]);

    return { dados, total };
  }

  // ==========================================
  // 4. AGENDA DE EVENTOS
  // ==========================================

  async buscarEventosAgenda(de: Date, ate: Date) {
    return this.prisma.evento.findMany({
      where: {
        status: StatusEvento.ATIVO,
        data: { gte: de, lte: ate },
        contratacoes: {
          some: { status: StatusContratacao.ATIVA },
        },
      },
      include: {
        organizador: { select: { id: true, nome: true, email: true, telefone: true } },
        contratacoes: {
          where: { status: StatusContratacao.ATIVA },
          include: {
            perfilFornecedor: {
              select: { id: true, nomeComercial: true, statusAprovacao: true },
            },
            ocorrencias: {
              where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
              select: { id: true, status: true },
            },
          },
        },
      },
      orderBy: { data: 'asc' },
    });
  }

  // ==========================================
  // 5. RELATÓRIOS
  // ==========================================

  async buscarTodasContratacoesRelatorio(dataInicio: Date) {
    return this.prisma.contratacao.findMany({
      where: { criadoEm: { gte: dataInicio } },
      include: {
        evento: {
          select: {
            nome: true,
            data: true,
            organizador: { select: { nome: true, email: true } },
          },
        },
        perfilFornecedor: {
          select: {
            nomeComercial: true,
            statusAprovacao: true,
            verificacao: { select: { cnpj: true } },
          },
        },
        ocorrencias: {
          where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
          select: { id: true },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async buscarTodosMovimentosRelatorio(dataInicio: Date) {
    return this.prisma.pagamento.findMany({
      where: { criadoEm: { gte: dataInicio } },
      include: {
        contratacao: {
          include: {
            evento: {
              select: {
                nome: true,
                organizador: { select: { nome: true, email: true } },
              },
            },
            perfilFornecedor: { select: { nomeComercial: true } },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async buscarTodosUsuariosRelatorio(dataInicio: Date) {
    return this.prisma.usuario.findMany({
      where: { criadoEm: { gte: dataInicio } },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        criadoEm: true,
        bloqueadoEm: true,
        motivoBloqueio: true,
        telefone: true,
        _count: {
          select: {
            eventos: true,
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }

  async buscarTodosFornecedoresRelatorio(dataInicio: Date) {
    return this.prisma.perfilFornecedor.findMany({
      where: { criadoEm: { gte: dataInicio } },
      include: {
        usuario: { select: { email: true } },
        bairro: { select: { nome: true } },
        contratacoes: {
          select: {
            avaliacoes: {
              where: { revelada: true, ocultadaEm: null, autor: 'ORGANIZADOR' },
              select: { nota: true },
            },
          },
        },
        _count: { select: { contratacoes: true } },
      },
      orderBy: { criadoEm: 'desc' },
    });
  }
}
