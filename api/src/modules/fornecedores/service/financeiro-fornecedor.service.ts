import { Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  StatusContratacao,
  StatusOcorrencia,
  StatusPagamento,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FiltroExtratoFinanceiroDto } from '../dto/extrato-financeiro.dto';
import { FornecedoresRepository } from '../repository/fornecedores.repository';

export interface ResumoFinanceiroFornecedor {
  recebido: string;
  aReceber: string;
  totalContratado: string;
  emPreReserva: string;
  reembolsado: string;
  proximosRepasses: Array<{
    contratacaoId: string;
    eventoId: string;
    eventoNome: string;
    valor: string;
    dataPrevista: string | null;
    status: 'LIBERADO' | 'AGUARDANDO_EVENTO' | 'EM_CUSTODIA' | 'CONGELADO_POR_OCORRENCIA';
  }>;
}

@Injectable()
export class FinanceiroFornecedorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fornecedoresRepo: FornecedoresRepository,
  ) {}

  async obterResumo(usuarioId: string): Promise<ResumoFinanceiroFornecedor> {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const contratacoes = await this.prisma.contratacao.findMany({
      where: { perfilFornecedorId: perfil.id },
      include: {
        pagamentos: true,
        evento: {
          select: {
            id: true,
            nome: true,
            data: true,
            semData: true,
          },
        },
        ocorrencias: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    let recebido = new Prisma.Decimal(0);
    let aReceber = new Prisma.Decimal(0);
    let totalContratado = new Prisma.Decimal(0);
    let emPreReserva = new Prisma.Decimal(0);
    let reembolsado = new Prisma.Decimal(0);

    const agora = new Date();
    const proximosRepasses: ResumoFinanceiroFornecedor['proximosRepasses'] = [];

    for (const c of contratacoes) {
      if (c.status === StatusContratacao.ATIVA) {
        totalContratado = totalContratado.plus(c.valor);

        // Se saldo ainda não foi pago, entra como a receber futuro
        if (!c.saldoPagoEm && c.saldoRestante.gt(0)) {
          aReceber = aReceber.plus(c.saldoRestante);
        }

        const temOcorrenciaAtiva = c.ocorrencias.some(
          (o) => o.status === StatusOcorrencia.ABERTA || o.status === StatusOcorrencia.EM_ANALISE,
        );

        let dataPrevista: string | null = null;
        let statusRepasse: 'LIBERADO' | 'AGUARDANDO_EVENTO' | 'EM_CUSTODIA' | 'CONGELADO_POR_OCORRENCIA' =
          'AGUARDANDO_EVENTO';

        if (temOcorrenciaAtiva) {
          statusRepasse = 'CONGELADO_POR_OCORRENCIA';
        } else if (c.evento.data && c.evento.data <= agora) {
          statusRepasse = 'LIBERADO';
        } else {
          statusRepasse = 'EM_CUSTODIA';
        }

        if (c.evento.data) {
          const previsao = new Date(c.evento.data.getTime() + 2 * 24 * 60 * 60 * 1000);
          dataPrevista = previsao.toISOString();
        }

        proximosRepasses.push({
          contratacaoId: c.id,
          eventoId: c.evento.id,
          eventoNome: c.evento.nome,
          valor: c.valor.toFixed(2),
          dataPrevista,
          status: statusRepasse,
        });
      } else if (c.status === StatusContratacao.PRE_RESERVADA) {
        if (!c.preReservaExpiraEm || c.preReservaExpiraEm > agora) {
          emPreReserva = emPreReserva.plus(c.valorSinal.gt(0) ? c.valorSinal : c.valor);
        }
      }

      for (const p of c.pagamentos) {
        if (p.status === StatusPagamento.REPASSADO || p.repassadoEm !== null) {
          recebido = recebido.plus(p.valor);
        } else if (p.status === StatusPagamento.PAGO || p.status === StatusPagamento.EM_CUSTODIA) {
          aReceber = aReceber.plus(p.valor);
        } else if (p.status === StatusPagamento.REEMBOLSADO) {
          reembolsado = reembolsado.plus(p.valor);
        }
      }
    }

    return {
      recebido: recebido.toFixed(2),
      aReceber: aReceber.toFixed(2),
      totalContratado: totalContratado.toFixed(2),
      emPreReserva: emPreReserva.toFixed(2),
      reembolsado: reembolsado.toFixed(2),
      proximosRepasses,
    };
  }

  async listarExtrato(usuarioId: string, filtro: FiltroExtratoFinanceiroDto) {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const where: Prisma.PagamentoWhereInput = {
      contratacao: {
        perfilFornecedorId: perfil.id,
      },
    };

    if (filtro.status) {
      where.status = filtro.status;
    }

    if (filtro.tipo) {
      where.tipo = filtro.tipo;
    }

    if (filtro.dataInicio || filtro.dataFim) {
      where.criadoEm = {};
      if (filtro.dataInicio) {
        where.criadoEm.gte = new Date(filtro.dataInicio);
      }
      if (filtro.dataFim) {
        where.criadoEm.lte = new Date(filtro.dataFim);
      }
    }

    const pagina = filtro.pagina ?? 1;
    const limite = filtro.limite ?? 20;
    const skip = (pagina - 1) * limite;

    const [pagamentos, total] = await Promise.all([
      this.prisma.pagamento.findMany({
        where,
        include: {
          contratacao: {
            select: {
              id: true,
              eventoId: true,
              evento: {
                select: {
                  nome: true,
                },
              },
            },
          },
        },
        orderBy: { criadoEm: 'desc' },
        skip,
        take: limite,
      }),
      this.prisma.pagamento.count({ where }),
    ]);

    return {
      dados: pagamentos.map((p) => ({
        id: p.id,
        contratacaoId: p.contratacao.id,
        eventoId: p.contratacao.eventoId,
        eventoNome: p.contratacao.evento.nome,
        tipo: p.tipo,
        valor: p.valor.toFixed(2),
        status: p.status,
        modo: p.modo,
        forma: p.forma,
        recibo: p.recibo,
        repassadoEm: p.repassadoEm,
        criadoEm: p.criadoEm,
      })),
      total,
      pagina,
      limite,
      totalPaginas: Math.ceil(total / limite) || 1,
    };
  }
}
