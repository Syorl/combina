import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  PapelAvaliacao,
  PapelCancelamento,
  PerfilUsuario,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
  TipoNotificacao,
  type Proposta,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { SELECT_CONTRATACAO, type ContratacaoProjetada } from '../../contratacoes/repository/contratacao.select';
import { ContratosService } from '../../contratacoes/service/contratos.service';
import { SolicitacoesRepository } from '../../solicitacoes/repository/solicitacoes.repository';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { AgendaFornecedorService } from '../../fornecedores/service/agenda-fornecedor.service';
import { ConfiguracoesPlataformaService } from '../../admin/service/configuracoes-plataforma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarPropostaDto } from '../dto/criar-proposta.dto';
import { CuponsService } from '../../cupons/service/cupons.service';
import { PropostasRepository } from '../repository/propostas.repository';
import { calcularSinalESaldo } from '../utils/sinal.util';

@Injectable()
export class PropostasService {
  constructor(
    private readonly propostas: PropostasRepository,
    private readonly solicitacoes: SolicitacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly agenda: AgendaFornecedorService,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
    private readonly prisma: PrismaService,
    @Optional() private readonly contratosService?: ContratosService,
    @Optional() private readonly cupons?: CuponsService,
    @Optional() private readonly configuracoes?: ConfiguracoesPlataformaService,
  ) {}

  async criar(fornecedorUsuarioId: string, solicitacaoId: string, dto: CriarPropostaDto): Promise<Proposta> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(solicitacaoId);
    const perfil = await this.fornecedores.buscarPorUsuarioId(fornecedorUsuarioId);

    if (!solicitacao || !perfil || solicitacao.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new BadRequestException('Fornecedor deve estar aprovado para enviar propostas');
    }

    if (
      solicitacao.status !== StatusSolicitacao.PENDENTE &&
      solicitacao.status !== StatusSolicitacao.RESPONDIDA
    ) {
      throw new BadRequestException(`Não é possível enviar proposta para uma solicitação ${solicitacao.status}`);
    }

    if (
      solicitacao.evento.status !== StatusEvento.ATIVO ||
      !solicitacao.evento.data ||
      solicitacao.evento.data <= new Date()
    ) {
      throw new BadRequestException('O evento associado deve estar ativo e com data futura');
    }

    const validaAte = new Date(dto.validaAte);
    const agora = new Date();
    if (validaAte <= agora || validaAte > solicitacao.evento.data) {
      throw new BadRequestException(
        'A validade da proposta deve ser futura e anterior ou igual à data do evento',
      );
    }

    const percentualPadrao =
      dto.percentualSinal !== undefined && dto.percentualSinal !== null
        ? dto.percentualSinal
        : this.configuracoes
        ? await this.configuracoes.obterPercentualSinalPadrao()
        : 40;

    const { percentualSinal, valorSinal, saldoRestante } = calcularSinalESaldo(
      dto.valor,
      percentualPadrao,
    );

    return this.propostas.executarTransacao(async (tx) => {
      await this.propostas.substituirEnviadas(solicitacaoId, tx);

      const novaProposta = await this.propostas.criar(
        {
          solicitacaoId,
          valor: dto.valor,
          percentualSinal,
          valorSinal,
          saldoRestante,
          descricao: dto.descricao,
          validaAte,
          status: StatusProposta.ENVIADA,
          // Desconto do combo copiado do servidor (o fornecedor não escolhe aqui).
          descontoComboPercentual: solicitacao.combo?.descontoPercentual ?? null,
        },
        tx,
      );

      await tx.solicitacao.update({
        where: { id: solicitacaoId },
        data: { status: StatusSolicitacao.RESPONDIDA },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: solicitacao.evento.organizadorId,
          tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
          titulo: 'Nova proposta recebida',
          mensagem: `O fornecedor ${perfil.nomeComercial} enviou uma proposta para o evento "${solicitacao.evento.nome}".`,
          link: `/organizador/solicitacoes/${solicitacao.id}`,
          eventoId: solicitacao.evento.id,
        },
        tx,
      );

      return novaProposta;
    });
  }

  async listarPorSolicitacao(
    usuarioId: string,
    solicitacaoId: string,
  ): Promise<Array<Proposta & { respondeuEmMinutos: number }>> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(solicitacaoId);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = perfil !== null && solicitacao.perfilFornecedorId === perfil.id;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const propostas = await this.propostas.listarPorSolicitacao(solicitacaoId);
    return propostas.map((p) => {
      const minutos =
        p.criadoEm && solicitacao.criadoEm
          ? Math.max(
              0,
              Math.round(
                (new Date(p.criadoEm).getTime() - new Date(solicitacao.criadoEm).getTime()) / 60000,
              ),
            )
          : 0;
      return {
        ...p,
        respondeuEmMinutos: minutos,
      };
    });
  }

  async recusar(organizadorId: string, propostaId: string): Promise<Proposta> {
    const proposta = await this.propostas.buscarPorIdCompleta(propostaId);
    if (!proposta || proposta.solicitacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Proposta não encontrada');
    }

    if (proposta.status !== StatusProposta.ENVIADA) {
      throw new BadRequestException('Apenas propostas com status ENVIADA podem ser recusadas');
    }

    return this.propostas.executarTransacao(async (tx) => {
      const atualizada = await tx.proposta.update({
        where: { id: propostaId },
        data: { status: StatusProposta.RECUSADA },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: proposta.solicitacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.PROPOSTA_RECUSADA,
          titulo: 'Proposta recusada',
          mensagem: `Sua proposta para o evento "${proposta.solicitacao.evento.nome}" foi recusada pelo organizador.`,
          link: `/fornecedor/solicitacoes/${proposta.solicitacaoId}`,
        },
        tx,
      );

      return atualizada;
    });
  }

  async aceitar(organizadorId: string, propostaId: string, codigoCupom?: string): Promise<ContratacaoProjetada> {
    const proposta = await this.propostas.buscarPorIdCompleta(propostaId);
    if (!proposta || proposta.solicitacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Proposta não encontrada');
    }

    if (proposta.status !== StatusProposta.ENVIADA) {
      throw new ConflictException('Proposta não está mais disponível para aceite');
    }

    if (proposta.validaAte < new Date()) {
      throw new BadRequestException('Proposta vencida não pode ser aceita');
    }

    if (
      proposta.solicitacao.evento.status !== StatusEvento.ATIVO ||
      !proposta.solicitacao.evento.data ||
      proposta.solicitacao.evento.data <= new Date()
    ) {
      throw new BadRequestException('O evento deve estar ativo e com data futura para contratação');
    }

    if (proposta.solicitacao.perfilFornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new BadRequestException('O fornecedor deve estar aprovado para contratação');
    }

    const dataEventoContratacao = proposta.solicitacao.evento.data;

    // Valida se o fornecedor possui disponibilidade na data do evento (capacidade diária e bloqueios)
    const disp = await this.agenda.verificarDisponibilidade(
      proposta.solicitacao.perfilFornecedorId,
      dataEventoContratacao,
    );
    if (!disp.disponivel) {
      throw new ConflictException(
        disp.motivo || 'Fornecedor não possui disponibilidade na data do evento',
      );
    }

    return this.propostas.executarTransacao(async (tx) => {
      const atualizacao = await tx.proposta.updateMany({
        where: {
          id: propostaId,
          status: StatusProposta.ENVIADA,
        },
        data: {
          status: StatusProposta.ACEITA,
        },
      });

      if (atualizacao.count !== 1) {
        throw new ConflictException('Proposta já foi aceita ou atualizada por outra requisição');
      }

      // Concorrência atômica: valida capacidade novamente sob transação
      const dispTx = await this.agenda.verificarDisponibilidade(
        proposta.solicitacao.perfilFornecedorId,
        dataEventoContratacao,
        tx,
      );
      if (!dispTx.disponivel) {
        throw new ConflictException(
          dispTx.motivo || 'Data do evento já ocupada na agenda do fornecedor',
        );
      }

      await tx.solicitacao.update({
        where: { id: proposta.solicitacaoId },
        data: { status: StatusSolicitacao.CONTRATADA },
      });

      // Pré-reserva expira em 48 horas a contar do momento do aceite
      const preReservaExpiraEm = new Date(Date.now() + 48 * 60 * 60 * 1000);
      // Saldo restante vence 30 dias antes do evento
      const saldoVenceEm = new Date(
        dataEventoContratacao.getTime() - 30 * 24 * 60 * 60 * 1000,
      );

      // Cupom: o desconto sai do valor da proposta, calculado aqui no servidor; o uso é registrado na mesma transação.
      let valorContratado = proposta.valor;
      let valorSinal = proposta.valorSinal;
      let saldoRestante = proposta.saldoRestante;
      let descontoCupom: string | undefined;
      if (codigoCupom && this.cupons) {
        const uso = await this.cupons.consumir(tx, organizadorId, {
          codigo: codigoCupom,
          contexto: 'PROPOSTAS',
          perfilFornecedorId: proposta.solicitacao.perfilFornecedorId,
          base: proposta.valor,
          propostaId: proposta.id,
        });
        valorContratado = proposta.valor.sub(uso.valorDesconto);
        ({ valorSinal, saldoRestante } = calcularSinalESaldo(valorContratado, proposta.percentualSinal));
        descontoCupom = uso.valorDesconto.toFixed(2);
      }

      const contratacao = await tx.contratacao.create({
        data: {
          propostaId: proposta.id,
          eventoId: proposta.solicitacao.eventoId,
          perfilFornecedorId: proposta.solicitacao.perfilFornecedorId,
          valor: valorContratado,
          percentualSinal: proposta.percentualSinal,
          valorSinal,
          saldoRestante,
          status: StatusContratacao.PRE_RESERVADA,
          preReservaExpiraEm,
          saldoVenceEm,
        },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: proposta.solicitacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.PROPOSTA_ACEITA,
          titulo: 'Proposta aceita (Pré-reserva de 48h)',
          mensagem: `Sua proposta para o evento "${proposta.solicitacao.evento.nome}" foi aceita! A data está pré-reservada por 48 horas aguardando pagamento do sinal.`,
          link: `/fornecedor/contratacoes/${contratacao.id}`,
        },
        tx,
      );

      await this.auditoria.registrarEm(tx, {
        acao: 'PROPOSTA_ACEITA',
        atorId: organizadorId,
        alvoTipo: 'contratacao',
        alvoId: contratacao.id,
        detalhes: { propostaId: proposta.id, preReservaExpiraEm, ...(descontoCupom ? { descontoCupom } : {}) },
      });

      if (this.contratosService) {
        await this.contratosService.criarContratoParaContratacao(contratacao.id, tx);
      }

      return tx.contratacao.findUniqueOrThrow({
        where: { id: contratacao.id },
        select: SELECT_CONTRATACAO,
      });
    });
  }

  async compararPropostas(
    usuarioId: string,
    eventoId: string,
    ids: string[],
  ): Promise<PropostaComparada[]> {
    if (!ids || ids.length < 2 || ids.length > 4) {
      throw new BadRequestException('É necessário informar entre 2 e 4 propostas para comparação.');
    }

    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
    });

    if (!evento || evento.organizadorId !== usuarioId) {
      throw new NotFoundException('Evento não encontrado');
    }

    const propostas = await this.prisma.proposta.findMany({
      where: {
        id: { in: ids },
      },
      include: {
        solicitacao: {
          include: {
            perfilFornecedor: {
              include: {
                usuario: {
                  select: {
                    id: true,
                    nome: true,
                  },
                },
                servicos: {
                  where: { ativo: true },
                  select: {
                    categoria: true,
                    titulo: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (propostas.length !== ids.length) {
      throw new NotFoundException('Proposta não encontrada para este evento');
    }

    const todasPertencemAoEvento = propostas.every(
      (p) => p.solicitacao && p.solicitacao.eventoId === eventoId,
    );
    if (!todasPertencemAoEvento) {
      throw new NotFoundException('Proposta não encontrada para este evento');
    }

    const todasEnviadas = propostas.every((p) => p.status === StatusProposta.ENVIADA);
    if (!todasEnviadas) {
      throw new BadRequestException('Todas as propostas comparadas devem estar com status ENVIADA.');
    }

    const limite90Dias = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const resultados: PropostaComparada[] = [];

    for (const proposta of propostas) {
      const pf = proposta.solicitacao.perfilFornecedor;

      const [cancelamentos, avaliacoes, avaliacoesAgora, disponibilidade] = await Promise.all([
        this.prisma.contratacao.count({
          where: {
            perfilFornecedorId: pf.id,
            status: StatusContratacao.CANCELADA,
            canceladoPor: PapelCancelamento.FORNECEDOR,
            atualizadoEm: { gte: limite90Dias },
          },
        }),
        this.prisma.avaliacao.findMany({
          where: {
            contratacao: { perfilFornecedorId: pf.id },
            autor: PapelAvaliacao.ORGANIZADOR,
            revelada: true,
            ocultadaEm: null,
          },
          select: { nota: true },
        }),
        this.prisma.avaliacaoAgora?.findMany
          ? this.prisma.avaliacaoAgora.findMany({
              where: {
                pedido: { perfilFornecedorId: pf.id },
                autorPapel: PerfilUsuario.ORGANIZADOR,
                revelada: true,
              },
              select: { nota: true },
            })
          : Promise.resolve([]),
        evento.data
          ? this.agenda.verificarDisponibilidade(pf.id, evento.data)
          : Promise.resolve({ disponivel: true, motivo: null }),
      ]);

      const notas = [
        ...avaliacoes.map((a) => Number(a.nota)),
        ...avaliacoesAgora.map((a) => a.nota),
      ];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;

      const respondeuEmMinutos =
        proposta.criadoEm && proposta.solicitacao?.criadoEm
          ? Math.max(
              0,
              Math.round(
                (new Date(proposta.criadoEm).getTime() -
                  new Date(proposta.solicitacao.criadoEm).getTime()) /
                  60000,
              ),
            )
          : 0;

      const superFornecedor =
        notaMedia !== null &&
        notaMedia >= 4.8 &&
        totalAvaliacoes >= 10 &&
        cancelamentos === 0;

      const selos: string[] = [];
      if (respondeuEmMinutos <= 120) selos.push('RESPONDE_RAPIDO');
      if (superFornecedor) selos.push('SUPER_FORNECEDOR');

      const dataVencimentoSaldo = evento.data
        ? new Date(evento.data.getTime() - 30 * 24 * 60 * 60 * 1000)
        : null;

      const itensInclusos = proposta.descricao
        ? proposta.descricao
            .split('\n')
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        : [];

      resultados.push({
        id: proposta.id,
        solicitacaoId: proposta.solicitacaoId,
        status: proposta.status,
        valorTotal: Number(proposta.valor).toFixed(2),
        percentualSinal: proposta.percentualSinal,
        valorSinal: Number(proposta.valorSinal).toFixed(2),
        saldoRestante: Number(proposta.saldoRestante).toFixed(2),
        dataVencimentoSaldo,
        validaAte: proposta.validaAte,
        descricao: proposta.descricao,
        itensInclusos,
        itensNaoInclusos: [],
        respondeuEmMinutos,
        fornecedor: {
          id: pf.id,
          usuarioId: pf.usuarioId,
          nomeComercial: pf.nomeComercial,
          fotoUrl: pf.logoUrl,
          cidade: pf.cidade,
          uf: pf.uf,
          categoria: pf.servicos?.[0]?.categoria ?? null,
          notaMedia,
          totalAvaliacoes,
          superFornecedor,
          selos,
          cancelamentos90Dias: cancelamentos,
          disponibilidadeNaData: disponibilidade.disponivel ? 'Livre' : 'Sob consulta',
        },
        politicaCancelamento: 'Reembolso integral até 7 dias antes do evento; 50% após este prazo.',
      });
    }

    return resultados;
  }
}

export interface PropostaComparada {
  id: string;
  solicitacaoId: string;
  status: string;
  valorTotal: string;
  percentualSinal: number;
  valorSinal: string;
  saldoRestante: string;
  dataVencimentoSaldo: Date | null;
  validaAte: Date;
  descricao: string;
  itensInclusos: string[];
  itensNaoInclusos: string[];
  respondeuEmMinutos: number;
  fornecedor: {
    id: string;
    usuarioId: string;
    nomeComercial: string;
    fotoUrl: string | null;
    cidade: string;
    uf: string;
    categoria: string | null;
    notaMedia: number | null;
    totalAvaliacoes: number;
    superFornecedor?: boolean;
    selos?: string[];
    cancelamentos90Dias: number;
    disponibilidadeNaData: string;
  };
  politicaCancelamento: string;
}
