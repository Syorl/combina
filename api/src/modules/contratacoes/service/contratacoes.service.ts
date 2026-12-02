import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  ModoPagamento,
  OrigemBloqueioAgenda,
  PapelAvaliacao,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  TipoNotificacao,
  TipoPagamento,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { ReputacaoRepository } from '../../avaliacoes/repository/reputacao.repository';
import { IndicacaoService } from '../../conta/service/indicacao.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { gerarNumeroReciboCMB } from '../../propostas/utils/sinal.util';
import type { PagarSaldoDto } from '../dto/pagar-saldo.dto';
import type { PagarSinalDto } from '../dto/pagar-sinal.dto';
import type { PedirSubstitutosDto } from '../dto/pedir-substitutos.dto';
import { calcularDistanciaKm } from '../utils/distancia.util';
import { SELECT_CONTRATACAO, type ContratacaoProjetada } from '../repository/contratacao.select';
import { ContratacoesRepository, type ContratacaoComRelacoes } from '../repository/contratacoes.repository';

@Injectable()
export class ContratacoesService {
  constructor(
    private readonly contratacoes: ContratacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
    private readonly indicacao: IndicacaoService,
    @Optional() private readonly reputacao?: ReputacaoRepository,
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

      const organizadorIds = dados
        .map((c) => (c.evento as { organizadorId?: string }).organizadorId)
        .filter((id): id is string => Boolean(id));
      const resumosClientes = this.reputacao
        ? await this.reputacao.obterResumosClientesEmLote(organizadorIds)
        : null;

      // Mascara endereço se a contratação não estiver ATIVA e oculta avaliações não reveladas da outra parte
      const dadosMascarados = dados.map((c) => {
        const avaliacoes = (c.avaliacoes ?? []).filter(
          (a) => a.revelada || a.autor === PapelAvaliacao.FORNECEDOR,
        );
        const { organizadorId, ...eventoBase } = c.evento as typeof c.evento & {
          organizadorId?: string;
        };
        const { usuarioId: _uid, ...perfilFornecedorLimpo } =
          c.perfilFornecedor as typeof c.perfilFornecedor & { usuarioId?: string };
        const rep = organizadorId ? resumosClientes?.get(organizadorId) : undefined;
        const evento = {
          ...eventoBase,
          endereco: c.status !== StatusContratacao.ATIVA ? null : eventoBase.endereco,
          organizador: {
            ...eventoBase.organizador,
            ...(rep
              ? {
                  notaMedia: rep.notaMedia,
                  totalAvaliacoes: rep.totalAvaliacoes,
                  novoNoCombina: rep.novoNoCombina,
                }
              : {}),
          },
        };
        return {
          ...c,
          avaliacoes,
          evento,
          perfilFornecedor: perfilFornecedorLimpo,
        };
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

    const resumosForn = this.reputacao
      ? await this.reputacao.obterResumosFornecedoresEmLote(
          dados.map((c) => c.perfilFornecedorId),
        )
      : null;

    const dadosFiltrados = dados.map((c) => {
      const rep = resumosForn?.get(c.perfilFornecedorId);
      return {
        ...c,
        perfilFornecedor: {
          ...c.perfilFornecedor,
          ...(rep
            ? {
                notaMedia: rep.notaMedia,
                totalAvaliacoes: rep.totalAvaliacoes,
                novoNoCombina: rep.novoNoCombina,
              }
            : {}),
        },
        avaliacoes: (c.avaliacoes ?? []).filter(
          (a) => a.revelada || a.autor === PapelAvaliacao.ORGANIZADOR,
        ),
      };
    });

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

    const [repClienteMap, repFornMap] = this.reputacao
      ? await Promise.all([
          ehFornecedor
            ? this.reputacao.obterResumosClientesEmLote([organizadorId])
            : Promise.resolve(null),
          !ehFornecedor
            ? this.reputacao.obterResumosFornecedoresEmLote([contratacao.perfilFornecedorId])
            : Promise.resolve(null),
        ])
      : [null, null];

    const repCliente = repClienteMap?.get(organizadorId);
    const repForn = repFornMap?.get(contratacao.perfilFornecedorId);

    return {
      ...contratacao,
      avaliacoes,
      evento: {
        ...evento,
        organizador: {
          ...evento.organizador,
          ...(repCliente
            ? {
                notaMedia: repCliente.notaMedia,
                totalAvaliacoes: repCliente.totalAvaliacoes,
                novoNoCombina: repCliente.novoNoCombina,
              }
            : {}),
        },
      },
      perfilFornecedor: {
        ...perfilFornecedor,
        ...(repForn
          ? {
              notaMedia: repForn.notaMedia,
              totalAvaliacoes: repForn.totalAvaliacoes,
              novoNoCombina: repForn.novoNoCombina,
            }
          : {}),
      },
    };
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
      if (!contratacao.evento.data) {
        throw new BadRequestException('O evento precisa ter uma data definida para ser contratado');
      }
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

      // 5.1. Bloqueia a data automaticamente na agenda do fornecedor
      const dataInicioDia = new Date(
        Date.UTC(
          dataEvento.getUTCFullYear(),
          dataEvento.getUTCMonth(),
          dataEvento.getUTCDate(),
          0,
          0,
          0,
          0,
        ),
      );
      const dataFimDia = new Date(
        Date.UTC(
          dataEvento.getUTCFullYear(),
          dataEvento.getUTCMonth(),
          dataEvento.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      );

      await tx.bloqueioAgenda.create({
        data: {
          perfilFornecedorId: contratacao.perfilFornecedorId,
          dataInicio: dataInicioDia,
          dataFim: dataFimDia,
          motivo: `Contratação: ${contratacao.evento.nome}`,
          origem: OrigemBloqueioAgenda.CONTRATACAO,
          contratacaoId: contratacao.id,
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

      // Concede créditos de indicação na primeira contratação
      await this.indicacao.processarCreditoPrimeiraContratacao(contratacaoId, tx);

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
    if (contratacao.evento.data && agora >= contratacao.evento.data) {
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

  async buscarSubstitutos(usuarioId: string, contratacaoId: string) {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: {
          include: { municipio: true },
        },
        proposta: {
          include: {
            solicitacao: {
              include: { servico: true },
            },
          },
        },
        perfilFornecedor: {
          include: {
            servicos: true,
          },
        },
      },
    });

    if (!contratacao || contratacao.evento.organizadorId !== usuarioId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    // Categoria do serviço original
    const categoria =
      contratacao.proposta.solicitacao.servico?.categoria ??
      contratacao.perfilFornecedor.servicos[0]?.categoria;

    if (!categoria) {
      return [];
    }

    const dataEvento = contratacao.evento.data;
    if (!dataEvento) {
      return [];
    }
    const inicioDia = new Date(new Date(dataEvento).setHours(0, 0, 0, 0));
    const fimDia = new Date(new Date(dataEvento).setHours(23, 59, 59, 999));

    // Busca fornecedores aprovados que prestam serviços na mesma categoria
    const candidatos = await this.prisma.perfilFornecedor.findMany({
      where: {
        id: { not: contratacao.perfilFornecedorId },
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        usuario: { bloqueadoEm: null },
        servicos: {
          some: {
            categoria,
            ativo: true,
          },
        },
      },
      include: {
        municipio: true,
        servicos: {
          where: { categoria, ativo: true },
        },
        bloqueiosAgenda: {
          where: {
            dataInicio: { lte: fimDia },
            dataFim: { gte: inicioDia },
          },
        },
        contratacoes: {
          where: {
            status: { in: [StatusContratacao.ATIVA, StatusContratacao.PRE_RESERVADA] },
            evento: {
              data: {
                gte: inicioDia,
                lte: fimDia,
              },
            },
          },
        },
        fotosPortfolio: {
          where: { descricaoAlt: { not: null } },
          orderBy: { ordem: 'asc' },
          take: 3,
        },
      },
    });

    const resultado = [];
    const eventoLat = contratacao.evento.municipio?.latitude ? Number(contratacao.evento.municipio.latitude) : null;
    const eventoLon = contratacao.evento.municipio?.longitude ? Number(contratacao.evento.municipio.longitude) : null;

    for (const f of candidatos) {
      // 1. Verifica agenda: sem bloqueio e com capacidade livre
      if (f.bloqueiosAgenda.length > 0) {
        continue;
      }
      if (f.contratacoes.length >= f.capacidadePorDia) {
        continue;
      }

      // 2. Verifica raio geográfico / localização
      let distanciaKm: number | null = null;
      if (f.municipioId === contratacao.evento.municipioId) {
        distanciaKm = 0;
      } else if (
        eventoLat !== null &&
        eventoLon !== null &&
        f.municipio?.latitude &&
        f.municipio?.longitude
      ) {
        const fLat = Number(f.municipio.latitude);
        const fLon = Number(f.municipio.longitude);
        distanciaKm = calcularDistanciaKm(eventoLat, eventoLon, fLat, fLon);

        if (distanciaKm > f.raioAtendimentoKm) {
          continue;
        }
      } else if (contratacao.evento.cidade && f.cidade.toLowerCase() !== contratacao.evento.cidade.toLowerCase()) {
        continue;
      }

      // 3. Diferença de preço
      const servico = f.servicos[0];
      const precoSubstituto = servico?.precoBase ? Number(servico.precoBase) : Number(contratacao.valor);
      const diferencaPreco = Number((precoSubstituto - Number(contratacao.valor)).toFixed(2));

      resultado.push({
        id: f.id,
        nomeComercial: f.nomeComercial,
        descricao: f.descricao,
        cidade: f.cidade,
        uf: f.uf,
        categoria,
        precoBase: servico?.precoBase ?? null,
        precoOriginal: Number(contratacao.valor),
        diferencaPreco,
        distanciaKm,
        fotos: f.fotosPortfolio.map((foto) => ({
          id: foto.id,
          url: `/arquivos/portfolio/${foto.arquivo}`,
          urlMiniatura: `/arquivos/portfolio/${foto.miniatura}`,
          largura: foto.largura,
          altura: foto.altura,
          descricaoAlt: foto.descricaoAlt,
          tipoEvento: foto.tipoEvento,
        })),
      });
    }

    return resultado;
  }

  async pedirSubstitutos(usuarioId: string, contratacaoId: string, dto: PedirSubstitutosDto) {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: true,
        proposta: {
          include: {
            solicitacao: {
              include: { servico: true },
            },
          },
        },
        perfilFornecedor: {
          include: {
            servicos: true,
          },
        },
      },
    });

    if (!contratacao || contratacao.evento.organizadorId !== usuarioId) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const categoria =
      contratacao.proposta.solicitacao.servico?.categoria ??
      contratacao.perfilFornecedor.servicos[0]?.categoria;

    const solicitacoesCriadas = [];

    for (const fornecedorId of dto.fornecedorIds) {
      const fornecedor = await this.prisma.perfilFornecedor.findUnique({
        where: { id: fornecedorId },
        include: {
          servicos: categoria ? { where: { categoria, ativo: true } } : undefined,
        },
      });

      if (!fornecedor || fornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
        continue;
      }

      const servicoId = fornecedor.servicos?.[0]?.id ?? null;
      const dataFormatada = contratacao.evento.data
        ? new Date(contratacao.evento.data).toLocaleDateString('pt-BR')
        : 'A definir';

      const solicitacao = await this.prisma.solicitacao.create({
        data: {
          eventoId: contratacao.eventoId,
          perfilFornecedorId: fornecedorId,
          servicoId,
          mensagem: `[PEDIDO URGENTE DE SUBSTITUIÇÃO] Solicitação urgente de proposta para o evento "${contratacao.evento.nome}" na data ${dataFormatada}. O fornecedor anterior cancelou.`,
          status: StatusSolicitacao.PENDENTE,
        },
      });

      await this.notificacoes.notificar({
        usuarioId: fornecedor.usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        titulo: 'Pedido urgente de substituição',
        mensagem: `Você recebeu uma solicitação urgente de proposta para o evento "${contratacao.evento.nome}" na data ${dataFormatada}.`,
        link: `/fornecedor/solicitacoes/${solicitacao.id}`,
      });

      solicitacoesCriadas.push(solicitacao);
    }

    return {
      mensagem: 'Solicitações urgentes de substituição enviadas com sucesso.',
      total: solicitacoesCriadas.length,
      solicitacoes: solicitacoesCriadas,
    };
  }
}
