import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  StatusAprovacaoFornecedor,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
  TipoNotificacao,
  type Solicitacao,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { EventosRepository } from '../../eventos/repository/eventos.repository';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { ServicosRepository } from '../../servicos/repository/servicos.repository';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AvaliacoesRepository } from '../../avaliacoes/repository/avaliacoes.repository';
import {
  MINIMO_AVALIACOES_EXIBIR_NOTA,
  ReputacaoRepository,
} from '../../avaliacoes/repository/reputacao.repository';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarSolicitacaoDto } from '../dto/criar-solicitacao.dto';
import { FiltroSolicitacoesEnviadasDto } from '../dto/filtro-solicitacoes-enviadas.dto';
import { SolicitacoesRepository, type SolicitacaoComRelacoes } from '../repository/solicitacoes.repository';

export interface SolicitacaoParaFornecedor {
  id: string;
  eventoId: string;
  perfilFornecedorId: string;
  servicoId: string | null;
  mensagem: string;
  moodboardAnexado: boolean;
  comboId: string | null;
  combo: { id: string; nome: string; descontoPercentual: number } | null;
  status: StatusSolicitacao;
  motivoRecusa: string | null;
  criadoEm: Date;
  atualizadoEm: Date;
  silenciada?: boolean;
  evento: {
    id: string;
    nome: string;
    data: Date | null;
    cidade: string | null;
    uf: string | null;
    convidadosEstimados: number | null;
    organizador: {
      nome: string;
      notaMedia?: number | null;
      totalAvaliacoes?: number;
      novoNoCombina?: boolean;
    };
  };
  servico: SolicitacaoComRelacoes['servico'];
  propostas: SolicitacaoComRelacoes['propostas'];
}

export type SolicitacaoDetalhe = (SolicitacaoComRelacoes | SolicitacaoParaFornecedor) & {
  silenciada: boolean;
};

function sanitizarParaFornecedor(
  solicitacao: SolicitacaoComRelacoes,
  stats?: { notaMedia: number | null; totalAvaliacoes: number; novoNoCombina?: boolean },
): SolicitacaoParaFornecedor {
  return {
    id: solicitacao.id,
    eventoId: solicitacao.eventoId,
    perfilFornecedorId: solicitacao.perfilFornecedorId,
    servicoId: solicitacao.servicoId,
    mensagem: solicitacao.mensagem,
    moodboardAnexado: solicitacao.moodboardAnexado,
    comboId: solicitacao.comboId,
    combo: solicitacao.combo ?? null,
    status: solicitacao.status,
    motivoRecusa: solicitacao.motivoRecusa,
    criadoEm: solicitacao.criadoEm,
    atualizadoEm: solicitacao.atualizadoEm,
    evento: {
      id: solicitacao.evento.id,
      nome: solicitacao.evento.nome,
      data: solicitacao.evento.data,
      cidade: solicitacao.evento.cidade,
      uf: solicitacao.evento.uf,
      convidadosEstimados: solicitacao.evento.convidadosEstimados,
      organizador: {
        nome: solicitacao.evento.organizador.nome,
        ...(stats !== undefined && {
          notaMedia: stats.notaMedia,
          totalAvaliacoes: stats.totalAvaliacoes,
          novoNoCombina:
            stats.novoNoCombina ?? stats.totalAvaliacoes < MINIMO_AVALIACOES_EXIBIR_NOTA,
        }),
      },
    },
    servico: solicitacao.servico,
    propostas: solicitacao.propostas,
  };
}

@Injectable()
export class SolicitacoesService {
  constructor(
    private readonly solicitacoes: SolicitacoesRepository,
    private readonly eventos: EventosRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly servicos: ServicosRepository,
    private readonly avaliacoes: AvaliacoesRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly prisma: PrismaService,
    @Optional() private readonly reputacao?: ReputacaoRepository,
  ) {}

  /** `comboId` só vem do serviço de combos (nunca do corpo da requisição). */
  async criar(organizadorId: string, dto: CriarSolicitacaoDto, extras: { comboId?: string } = {}): Promise<Solicitacao> {
    const evento = await this.eventos.buscarPorId(dto.eventoId);
    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado');
    }

    if (evento.status !== StatusEvento.ATIVO) {
      throw new BadRequestException('O evento deve estar ativo');
    }

    if (!evento.semData && (!evento.data || evento.data <= new Date())) {
      throw new BadRequestException('O evento deve estar ativo e com data futura');
    }

    const fornecedor = await this.fornecedores.buscarPorId(dto.fornecedorId);
    if (!fornecedor || fornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new NotFoundException('Fornecedor não encontrado');
    }

    if (dto.servicoId) {
      const servico = await this.servicos.buscarPorId(dto.servicoId);
      if (!servico || servico.perfilFornecedorId !== dto.fornecedorId || !servico.ativo) {
        throw new NotFoundException('Serviço não encontrado');
      }
    }

    if (dto.pacoteId) {
      const pacote = await this.prisma.pacote.findUnique({
        where: { id: dto.pacoteId },
      });
      if (!pacote || pacote.perfilFornecedorId !== dto.fornecedorId || !pacote.ativo) {
        throw new NotFoundException('Pacote não encontrado');
      }
    }

    if (evento.data) {
      const dataEvento = new Date(evento.data);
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

      const bloqueio = await this.prisma.bloqueioAgenda.findFirst({
        where: {
          perfilFornecedorId: dto.fornecedorId,
          dataInicio: { lte: dataFimDia },
          dataFim: { gte: dataInicioDia },
        },
      });

      if (bloqueio) {
        throw new ConflictException('Fornecedor não tem disponibilidade nesta data');
      }
    }

    const solicitacaoAtiva = await this.solicitacoes.buscarAtiva(dto.eventoId, dto.fornecedorId);
    if (solicitacaoAtiva) {
      throw new ConflictException('Já existe uma solicitação em andamento para este evento e fornecedor');
    }

    // Só anexa se o moodboard tiver ao menos uma foto.
    const moodboardAnexado = dto.anexarMoodboard === true && (await this.prisma.itemMoodboard.count({ where: { eventoId: dto.eventoId } })) > 0;

    const solicitacao = await this.solicitacoes.criar({
      eventoId: dto.eventoId,
      perfilFornecedorId: dto.fornecedorId,
      servicoId: dto.servicoId,
      pacoteId: dto.pacoteId,
      mensagem: dto.mensagem,
      status: StatusSolicitacao.PENDENTE,
      moodboardAnexado,
      ...(extras.comboId ? { comboId: extras.comboId } : {}),
    });

    await this.notificacoes.notificar({
      usuarioId: fornecedor.usuarioId,
      tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
      titulo: 'Nova solicitação recebida',
      mensagem: `Você recebeu uma solicitação para o evento "${evento.nome}".`,
      link: `/fornecedor/solicitacoes/${solicitacao.id}`,
      eventoId: evento.id,
    });

    return solicitacao;
  }

  async listarEnviadas(
    organizadorId: string,
    filtro: FiltroSolicitacoesEnviadasDto,
  ): Promise<RespostaPaginada<SolicitacaoComRelacoes>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.solicitacoes.listarEnviadas(organizadorId, filtro.eventoId, skip, porPagina),
      this.solicitacoes.contarEnviadas(organizadorId, filtro.eventoId),
    ]);

    const resumosForn = this.reputacao
      ? await this.reputacao.obterResumosFornecedoresEmLote(
          dados.map((s) => s.perfilFornecedorId),
        )
      : null;

    const dadosEnriquecidos = resumosForn
      ? dados.map((s) => {
          const rep = resumosForn.get(s.perfilFornecedorId);
          return rep && s.perfilFornecedor
            ? {
                ...s,
                perfilFornecedor: {
                  ...s.perfilFornecedor,
                  notaMedia: rep.notaMedia,
                  totalAvaliacoes: rep.totalAvaliacoes,
                  novoNoCombina: rep.novoNoCombina,
                },
              }
            : s;
        })
      : dados;

    return {
      dados: dadosEnriquecidos,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async listarRecebidas(
    fornecedorUsuarioId: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaPaginada<SolicitacaoParaFornecedor>> {
    const perfil = await this.fornecedores.buscarPorUsuarioId(fornecedorUsuarioId);
    if (!perfil) {
      return {
        dados: [],
        total: 0,
        pagina: paginacao.pagina ?? 1,
        porPagina: paginacao.porPagina ?? 10,
        totalPaginas: 1,
      };
    }

    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.solicitacoes.listarRecebidas(perfil.id, skip, porPagina),
      this.solicitacoes.contarRecebidas(perfil.id),
    ]);

    const resumosClientes = this.reputacao
      ? await this.reputacao.obterResumosClientesEmLote(
          dados.map((s) => s.evento.organizador.id),
        )
      : null;

    return {
      dados: dados.map((s) =>
        sanitizarParaFornecedor(s, resumosClientes?.get(s.evento.organizador.id)),
      ),
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async buscarPorId(usuarioId: string, id: string): Promise<SolicitacaoDetalhe> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfilFornecedor = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = Boolean(
      perfilFornecedor && solicitacao.perfilFornecedorId === perfilFornecedor.id,
    );

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const conversaSilenciada = this.prisma
      ? await this.prisma.conversaSilenciada.findUnique({
          where: {
            usuarioId_solicitacaoId: {
              usuarioId,
              solicitacaoId: id,
            },
          },
        })
      : null;
    const silenciada = Boolean(conversaSilenciada);

    if (ehFornecedor && !ehOrganizador) {
      const stats = await this.avaliacoes.obterStatsOrganizador(solicitacao.evento.organizador.id);
      const novoNoCombina = stats.totalAvaliacoes < MINIMO_AVALIACOES_EXIBIR_NOTA;
      return {
        ...sanitizarParaFornecedor(solicitacao, {
          notaMedia: novoNoCombina ? null : stats.notaMedia,
          totalAvaliacoes: stats.totalAvaliacoes,
          novoNoCombina,
        }),
        silenciada,
      };
    }

    const repForn = this.reputacao
      ? (await this.reputacao.obterResumosFornecedoresEmLote([solicitacao.perfilFornecedorId])).get(
          solicitacao.perfilFornecedorId,
        )
      : undefined;

    return {
      ...solicitacao,
      ...(repForn && solicitacao.perfilFornecedor
        ? {
            perfilFornecedor: {
              ...solicitacao.perfilFornecedor,
              notaMedia: repForn.notaMedia,
              totalAvaliacoes: repForn.totalAvaliacoes,
              novoNoCombina: repForn.novoNoCombina,
            },
          }
        : {}),
      silenciada,
    };
  }

  async cancelar(organizadorId: string, id: string): Promise<Solicitacao> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao || solicitacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    if (
      solicitacao.status !== StatusSolicitacao.PENDENTE &&
      solicitacao.status !== StatusSolicitacao.RESPONDIDA
    ) {
      throw new BadRequestException('Solicitação não pode ser cancelada no status atual');
    }

    const perfilFornecedor = await this.fornecedores.buscarPorId(solicitacao.perfilFornecedorId);

    return this.solicitacoes.executarTransacao(async (tx) => {
      await tx.proposta.updateMany({
        where: {
          solicitacaoId: id,
          status: StatusProposta.ENVIADA,
        },
        data: {
          status: StatusProposta.RECUSADA,
        },
      });

      const atualizada = await tx.solicitacao.update({
        where: { id },
        data: { status: StatusSolicitacao.CANCELADA },
      });

      if (perfilFornecedor) {
        await this.notificacoes.notificar(
          {
            usuarioId: perfilFornecedor.usuarioId,
            tipo: TipoNotificacao.SOLICITACAO_CANCELADA,
            titulo: 'Solicitação cancelada',
            mensagem: `A solicitação para o evento "${solicitacao.evento.nome}" foi cancelada pelo organizador.`,
            link: `/fornecedor/solicitacoes/${solicitacao.id}`,
          },
          tx,
        );
      }

      return atualizada;
    });
  }

  async recusar(fornecedorUsuarioId: string, id: string, motivo?: string): Promise<Solicitacao> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfil = await this.fornecedores.buscarPorUsuarioId(fornecedorUsuarioId);
    if (!perfil || solicitacao.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    if (
      solicitacao.status !== StatusSolicitacao.PENDENTE &&
      solicitacao.status !== StatusSolicitacao.RESPONDIDA
    ) {
      throw new BadRequestException('Solicitação não pode ser recusada no status atual');
    }

    return this.solicitacoes.executarTransacao(async (tx) => {
      await tx.proposta.updateMany({
        where: {
          solicitacaoId: id,
          status: StatusProposta.ENVIADA,
        },
        data: {
          status: StatusProposta.RECUSADA,
        },
      });

      const atualizada = await tx.solicitacao.update({
        where: { id },
        data: {
          status: StatusSolicitacao.RECUSADA,
          ...(motivo && { motivoRecusa: motivo }),
        },
      });

      const motivoTexto = motivo?.trim() ? ` Motivo: ${motivo.trim()}.` : '.';
      await this.notificacoes.notificar(
        {
          usuarioId: solicitacao.evento.organizadorId,
          tipo: TipoNotificacao.SOLICITACAO_RECUSADA,
          titulo: 'Solicitação recusada',
          mensagem: `A solicitação para o evento "${solicitacao.evento.nome}" foi recusada pelo fornecedor ${solicitacao.perfilFornecedor.nomeComercial}${motivoTexto}`,
          link: `/organizador/solicitacoes/${solicitacao.id}`,
        },
        tx,
      );

      return atualizada;
    });
  }

  async obterEstadoSilenciada(usuarioId: string, id: string): Promise<{ silenciada: boolean }> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfilFornecedor = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = Boolean(
      perfilFornecedor && solicitacao.perfilFornecedorId === perfilFornecedor.id,
    );

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const conversaSilenciada = this.prisma
      ? await this.prisma.conversaSilenciada.findUnique({
          where: {
            usuarioId_solicitacaoId: {
              usuarioId,
              solicitacaoId: id,
            },
          },
        })
      : null;

    return { silenciada: Boolean(conversaSilenciada) };
  }

  async silenciar(usuarioId: string, id: string): Promise<{ silenciada: boolean }> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfilFornecedor = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = Boolean(
      perfilFornecedor && solicitacao.perfilFornecedorId === perfilFornecedor.id,
    );

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    await this.prisma.conversaSilenciada.upsert({
      where: {
        usuarioId_solicitacaoId: {
          usuarioId,
          solicitacaoId: id,
        },
      },
      create: {
        usuarioId,
        solicitacaoId: id,
      },
      update: {},
    });

    return { silenciada: true };
  }

  async desilenciar(usuarioId: string, id: string): Promise<{ silenciada: boolean }> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(id);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfilFornecedor = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = Boolean(
      perfilFornecedor && solicitacao.perfilFornecedorId === perfilFornecedor.id,
    );

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    await this.prisma.conversaSilenciada.deleteMany({
      where: {
        usuarioId,
        solicitacaoId: id,
      },
    });

    return { silenciada: false };
  }
}
