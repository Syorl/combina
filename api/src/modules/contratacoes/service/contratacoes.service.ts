import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ModoPagamento,
  PapelAvaliacao,
  PerfilUsuario,
  Prisma,
  StatusContratacao,
  StatusPagamento,
  StatusProposta,
  TipoNotificacao,
  TipoPagamento,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { gerarNumeroReciboCMB } from '../../propostas/utils/sinal.util';
import type { PagarSaldoDto } from '../dto/pagar-saldo.dto';
import type { PagarSinalDto } from '../dto/pagar-sinal.dto';
import { SELECT_CONTRATACAO, type ContratacaoProjetada } from '../repository/contratacao.select';
import { ContratacoesRepository, type ContratacaoComRelacoes } from '../repository/contratacoes.repository';

@Injectable()
export class ContratacoesService {
  constructor(
    private readonly contratacoes: ContratacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  async listar(
    usuarioId: string,
    perfil: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<ContratacaoComRelacoes>> {
    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    if (perfil === PerfilUsuario.FORNECEDOR) {
      const perfilForn = await this.fornecedores.buscarPorUsuarioId(usuarioId);
      if (!perfilForn) {
        return {
          dados: [],
          total: 0,
          pagina,
          porPagina,
          totalPaginas: 1,
        };
      }

      const [dados, total] = await Promise.all([
        this.contratacoes.listarPorFornecedor(perfilForn.id, skip, porPagina),
        this.contratacoes.contarPorFornecedor(perfilForn.id),
      ]);

      // Mascara endereço se a contratação não estiver ATIVA e oculta avaliações não reveladas da outra parte
      const dadosMascarados = dados.map((c) => {
        const avaliacoes = (c.avaliacoes ?? []).filter(
          (a) => a.revelada || a.autor === PapelAvaliacao.FORNECEDOR,
        );
        if (c.status !== StatusContratacao.ATIVA) {
          return {
            ...c,
            avaliacoes,
            evento: {
              ...c.evento,
              endereco: null,
            },
          };
        }
        return { ...c, avaliacoes };
      });

      return {
        dados: dadosMascarados,
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina) || 1,
      };
    }

    const [dados, total] = await Promise.all([
      this.contratacoes.listarPorOrganizador(usuarioId, skip, porPagina),
      this.contratacoes.contarPorOrganizador(usuarioId),
    ]);

    const dadosFiltrados = dados.map((c) => ({
      ...c,
      avaliacoes: (c.avaliacoes ?? []).filter(
        (a) => a.revelada || a.autor === PapelAvaliacao.ORGANIZADOR,
      ),
    }));

    return {
      dados: dadosFiltrados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPorId(usuarioId: string, id: string): Promise<ContratacaoComRelacoes> {
    const contratacao = await this.contratacoes.buscarPorIdComDonos(id);
    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const { organizadorId, ...evento } = contratacao.evento;
    const { usuarioId: fornecedorUsuarioId, ...perfilFornecedor } = contratacao.perfilFornecedor;

    if (organizadorId !== usuarioId && fornecedorUsuarioId !== usuarioId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    // Mascara o endereço caso o solicitante seja o fornecedor e a contratação ainda não esteja ativa
    const ehFornecedor = fornecedorUsuarioId === usuarioId;
    if (ehFornecedor && contratacao.status !== StatusContratacao.ATIVA) {
      evento.endereco = null;
    }

    const avaliacoes = (contratacao.avaliacoes ?? []).filter((a) => {
      if (a.revelada) return true;
      if (ehFornecedor && a.autor === PapelAvaliacao.FORNECEDOR) return true;
      if (!ehFornecedor && a.autor === PapelAvaliacao.ORGANIZADOR) return true;
      return false;
    });

    return { ...contratacao, avaliacoes, evento, perfilFornecedor };
  }

  async pagarSinal(
    organizadorId: string,
    contratacaoId: string,
    dto: PagarSinalDto,
  ): Promise<ContratacaoProjetada> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: true,
        perfilFornecedor: true,
        proposta: true,
      },
    });

    if (!contratacao || contratacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    if (contratacao.status === StatusContratacao.ATIVA) {
      throw new ConflictException('O sinal já foi pago para esta contratação');
    }

    const agora = new Date();
    if (
      contratacao.status === StatusContratacao.EXPIRADA ||
      (contratacao.preReservaExpiraEm && agora > contratacao.preReservaExpiraEm)
    ) {
      if (contratacao.status !== StatusContratacao.EXPIRADA) {
        await this.prisma.contratacao.update({
          where: { id: contratacaoId },
          data: { status: StatusContratacao.EXPIRADA },
        });
      }
      throw new ConflictException('A pré-reserva expirou');
    }

    if (contratacao.status !== StatusContratacao.PRE_RESERVADA) {
      throw new ConflictException('Contratação não está no estado pré-reservada');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Gera recibo atômico
      const recibo = await gerarNumeroReciboCMB(tx);

      // 2. Busca créditos disponíveis do organizador
      const creditosDisponiveis = await tx.creditoOrganizador.findMany({
        where: {
          organizadorId,
          saldo: { gt: 0 },
          expiraEm: { gt: agora },
        },
        orderBy: { expiraEm: 'asc' },
      });

      const totalCredito = creditosDisponiveis.reduce(
        (acc, c) => acc.add(c.saldo),
        new Prisma.Decimal(0),
      );

      const valorSinal = new Prisma.Decimal(contratacao.valorSinal);
      let creditoAUsar = new Prisma.Decimal(0);

      if (totalCredito.greaterThan(0)) {
        creditoAUsar = totalCredito.greaterThan(valorSinal) ? valorSinal : totalCredito;

        let restanteParaAbater = new Prisma.Decimal(creditoAUsar);
        for (const credito of creditosDisponiveis) {
          if (restanteParaAbater.isZero()) break;
          const abatimento = credito.saldo.lessThanOrEqualTo(restanteParaAbater)
            ? credito.saldo
            : restanteParaAbater;
          const novoSaldo = credito.saldo.minus(abatimento);
          restanteParaAbater = restanteParaAbater.minus(abatimento);

          await tx.creditoOrganizador.update({
            where: { id: credito.id },
            data: {
              saldo: novoSaldo,
              usadoEm: novoSaldo.isZero() ? agora : null,
              contratacaoUsoId: contratacaoId,
            },
          });
        }
      }

      const valorEfetivoPago = valorSinal.minus(creditoAUsar);

      // 3. Vencimento do saldo (30 dias antes do evento)
      const dataEvento = contratacao.evento.data;
      const saldoVenceEm = new Date(dataEvento.getTime() - 30 * 24 * 60 * 60 * 1000);

      // 4. Concorrência atômica com updateMany
      const resUpdate = await tx.contratacao.updateMany({
        where: {
          id: contratacaoId,
          status: StatusContratacao.PRE_RESERVADA,
        },
        data: {
          status: StatusContratacao.ATIVA,
          sinalPagoEm: agora,
          reciboSinal: recibo,
          creditoUsado: creditoAUsar.greaterThan(0) ? creditoAUsar : undefined,
          saldoVenceEm,
        },
      });

      if (resUpdate.count !== 1) {
        throw new ConflictException('Sinal já foi pago ou contratação expirou');
      }

      // 5. Registra pagamento SINAL em custódia
      await tx.pagamento.create({
        data: {
          contratacaoId,
          valor: valorEfetivoPago,
          tipo: TipoPagamento.SINAL,
          status: StatusPagamento.EM_CUSTODIA,
          modo: ModoPagamento.SIMULADO,
          forma: dto.forma,
          recibo,
        },
      });

      // 6. Encerra propostas concorrentes da mesma solicitação
      if (contratacao.propostaId && contratacao.proposta?.solicitacaoId) {
        const concorrentes = await tx.proposta.findMany({
          where: {
            solicitacaoId: contratacao.proposta.solicitacaoId,
            id: { not: contratacao.propostaId },
            status: { in: [StatusProposta.ENVIADA] },
          },
          include: {
            solicitacao: {
              include: {
                perfilFornecedor: true,
                evento: true,
              },
            },
          },
        });

        if (concorrentes.length > 0) {
          await tx.proposta.updateMany({
            where: {
              id: { in: concorrentes.map((c) => c.id) },
            },
            data: { status: StatusProposta.RECUSADA },
          });

          for (const conc of concorrentes) {
            await this.notificacoes.notificar(
              {
                usuarioId: conc.solicitacao.perfilFornecedor.usuarioId,
                tipo: TipoNotificacao.PROPOSTA_RECUSADA,
                titulo: 'Proposta encerrada',
                mensagem: `Outra proposta foi aceita para o evento "${conc.solicitacao.evento.nome}". Agradecemos sua proposta!`,
                link: `/fornecedor/solicitacoes/${conc.solicitacaoId}`,
              },
              tx,
            );
          }
        }
      }

      // 7. Notificações
      await this.notificacoes.notificar(
        {
          usuarioId: contratacao.evento.organizadorId,
          tipo: TipoNotificacao.SINAL_PAGO,
          titulo: 'Sinal confirmado!',
          mensagem: `O sinal da contratação com ${contratacao.perfilFornecedor.nomeComercial} foi confirmado. Recibo: ${recibo}.`,
          link: `/organizador/contratacoes/${contratacaoId}`,
        },
        tx,
      );

      await this.notificacoes.notificar(
        {
          usuarioId: contratacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.SINAL_PAGO,
          titulo: 'Contratação confirmada!',
          mensagem: `O sinal para o evento "${contratacao.evento.nome}" foi pago. O endereço completo do evento foi liberado!`,
          link: `/fornecedor/contratacoes/${contratacaoId}`,
        },
        tx,
      );

      return tx.contratacao.findUniqueOrThrow({
        where: { id: contratacaoId },
        select: SELECT_CONTRATACAO,
      });
    });
  }

  async pagarSaldo(
    organizadorId: string,
    contratacaoId: string,
    dto: PagarSaldoDto,
  ): Promise<ContratacaoProjetada> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: true,
        perfilFornecedor: true,
      },
    });

    if (!contratacao || contratacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    if (contratacao.status !== StatusContratacao.ATIVA) {
      throw new ConflictException('Contratação não está ativa');
    }

    if (contratacao.saldoPagoEm) {
      throw new ConflictException('O saldo desta contratação já foi quitado');
    }

    const agora = new Date();
    if (agora >= contratacao.evento.data) {
      throw new BadRequestException('A data do evento já passou');
    }

    return this.prisma.$transaction(async (tx) => {
      const reciboSaldo = await gerarNumeroReciboCMB(tx);

      const resUpdate = await tx.contratacao.updateMany({
        where: {
          id: contratacaoId,
          status: StatusContratacao.ATIVA,
          saldoPagoEm: null,
        },
        data: {
          saldoPagoEm: agora,
          reciboSaldo,
        },
      });

      if (resUpdate.count !== 1) {
        throw new ConflictException('O saldo desta contratação já foi quitado ou ela não está ativa');
      }

      await tx.pagamento.create({
        data: {
          contratacaoId,
          valor: contratacao.saldoRestante,
          tipo: TipoPagamento.SALDO,
          status: StatusPagamento.EM_CUSTODIA,
          modo: ModoPagamento.SIMULADO,
          forma: dto.forma,
          recibo: reciboSaldo,
        },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: contratacao.evento.organizadorId,
          tipo: TipoNotificacao.SALDO_PAGO,
          titulo: 'Saldo quitado com sucesso',
          mensagem: `O saldo restante da contratação com ${contratacao.perfilFornecedor.nomeComercial} foi quitado. Recibo: ${reciboSaldo}.`,
          link: `/organizador/contratacoes/${contratacaoId}`,
        },
        tx,
      );

      await this.notificacoes.notificar(
        {
          usuarioId: contratacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.SALDO_PAGO,
          titulo: 'Saldo do contrato quitado',
          mensagem: `O organizador quitou o saldo restante do contrato para o evento "${contratacao.evento.nome}".`,
          link: `/fornecedor/contratacoes/${contratacaoId}`,
        },
        tx,
      );

      return tx.contratacao.findUniqueOrThrow({
        where: { id: contratacaoId },
        select: SELECT_CONTRATACAO,
      });
    });
  }

  async listarMeusCreditos(organizadorId: string): Promise<{
    saldoDisponivel: Prisma.Decimal;
    creditos: any[];
  }> {
    const agora = new Date();
    const creditos = await this.prisma.creditoOrganizador.findMany({
      where: {
        organizadorId,
        expiraEm: { gt: agora },
      },
      orderBy: { criadoEm: 'desc' },
    });

    const saldoDisponivel = creditos
      .filter((c) => c.saldo.greaterThan(0))
      .reduce((acc, c) => acc.add(c.saldo), new Prisma.Decimal(0));

    return {
      saldoDisponivel,
      creditos,
    };
  }
}
