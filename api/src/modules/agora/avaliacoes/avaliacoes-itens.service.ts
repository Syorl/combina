import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  PapelAvaliacao,
  PerfilUsuario,
  StatusContratacao,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AvaliarItensDto } from './dto/avaliar-itens.dto';

export function formatarNomePrimeiroEInicial(nomeCompleto: string): string {
  const partes = nomeCompleto.trim().split(/\s+/);
  if (partes.length === 1) return partes[0];
  const primeiro = partes[0];
  const sobrenome = partes[partes.length - 1];
  const inicial = sobrenome ? `${sobrenome.charAt(0).toUpperCase()}.` : '';
  return `${primeiro} ${inicial}`.trim();
}

export interface AgregadosItemAgora {
  itemAgoraId: string;
  notaMedia: number | null;
  totalAvaliacoes: number;
  seloFavoritoDaGalera: boolean;
  seloMaisPedido: boolean;
  comentariosRecentes: Array<{
    id: string;
    autor: string;
    nota: number;
    comentario: string | null;
    resposta: string | null;
    criadoEm: Date;
  }>;
}

@Injectable()
export class AvaliacoesItensService {
  private readonly logger = new Logger(AvaliacoesItensService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes?: NotificacoesService,
  ) {}

  /**
   * Avalia itens específicos de um PedidoAgora CONCLUÍDO.
   * Valida IDOR: só quem comprou e apenas itens que estavam no pedido.
   */
  async avaliarItensPedidoAgora(usuarioId: string, pedidoId: string, dto: AvaliarItensDto) {
    const pedido = await this.prisma.pedidoAgora.findUnique({
      where: { id: pedidoId },
      include: {
        itens: true,
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });

    if (!pedido) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (pedido.clienteId !== usuarioId) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (pedido.status !== StatusPedidoAgora.CONCLUIDO) {
      throw new BadRequestException('Apenas pedidos concluídos podem ter seus itens avaliados.');
    }

    // Coleta IDs dos itens do cardápio que constavam no pedido
    const itensCompradosIds = new Set(
      pedido.itens.map((i) => i.itemAgoraId).filter((id): id is string => Boolean(id)),
    );

    let temNotaCritica = false;

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.itens) {
        if (!itensCompradosIds.has(item.alvoId)) {
          throw new BadRequestException(
            `O item ${item.alvoId} não pertence a este pedido.`,
          );
        }

        const existente = await tx.avaliacaoItem.findUnique({
          where: {
            pedidoAgoraId_itemAgoraId: {
              pedidoAgoraId: pedido.id,
              itemAgoraId: item.alvoId,
            },
          },
        });

        if (existente) {
          throw new ConflictException(
            `O item ${item.alvoId} já foi avaliado neste pedido.`,
          );
        }

        if (item.nota <= 2) {
          temNotaCritica = true;
        }

        await tx.avaliacaoItem.create({
          data: {
            pedidoAgoraId: pedido.id,
            itemAgoraId: item.alvoId,
            autorId: usuarioId,
            nota: item.nota,
            comentario: item.comentario?.trim() || null,
          },
        });
      }
    });

    // Notificação de crítica (nota <= 2) para o fornecedor
    if (temNotaCritica && this.notificacoes) {
      try {
        await this.notificacoes.notificar({
          usuarioId: pedido.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.AVALIACAO_ITEM_CRITICA,
          titulo: 'Crítica recebida em item do cardápio',
          mensagem: 'Um cliente avaliou um item com nota baixa (≤ 2). Veja o feedback na aba Críticas e Elogios.',
          link: '/fornecedor/avaliacoes-itens',
        });
      } catch (err) {
        this.logger.warn(`Falha ao notificar crítica de item do pedido ${pedido.id}: ${err instanceof Error ? err.message : 'erro'}`);
      }
    }

    return {
      sucesso: true,
      mensagem: 'Avaliação dos itens registrada com sucesso.',
      totalAvaliados: dto.itens.length,
    };
  }

  /**
   * Avalia serviço ou pacote de uma contratação normal.
   */
  async avaliarItensContratacao(usuarioId: string, contratacaoId: string, dto: AvaliarItensDto) {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: { select: { organizadorId: true, data: true } },
        proposta: {
          include: {
            solicitacao: { select: { servicoId: true, pacoteId: true } },
          },
        },
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
          },
        },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    if (contratacao.evento.organizadorId !== usuarioId) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    if (contratacao.status !== StatusContratacao.ATIVA) {
      throw new BadRequestException('Apenas contratações ativas podem ser avaliadas.');
    }

    const agora = new Date();
    if (contratacao.evento.data && agora <= contratacao.evento.data) {
      throw new BadRequestException('Avaliações só podem ser feitas após a data do evento.');
    }

    // Só vale o serviço/pacote da solicitação que virou esta contratação (não qualquer item do fornecedor).
    const solicitacao = contratacao.proposta.solicitacao;
    const servicosValidos = new Set(solicitacao?.servicoId ? [solicitacao.servicoId] : []);
    const pacotesValidos = new Set(solicitacao?.pacoteId ? [solicitacao.pacoteId] : []);

    let temNotaCritica = false;

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.itens) {
        const ehServico = servicosValidos.has(item.alvoId);
        const ehPacote = pacotesValidos.has(item.alvoId);

        if (!ehServico && !ehPacote) {
          throw new BadRequestException(
            `O alvo ${item.alvoId} não pertence a esta contratação.`,
          );
        }

        if (item.nota <= 2) {
          temNotaCritica = true;
        }

        if (ehServico) {
          const existente = await tx.avaliacaoItem.findUnique({
            where: {
              contratacaoId_servicoId: {
                contratacaoId: contratacao.id,
                servicoId: item.alvoId,
              },
            },
          });
          if (existente) {
            throw new ConflictException(`O serviço ${item.alvoId} já foi avaliado.`);
          }

          await tx.avaliacaoItem.create({
            data: {
              contratacaoId: contratacao.id,
              servicoId: item.alvoId,
              autorId: usuarioId,
              nota: item.nota,
              comentario: item.comentario?.trim() || null,
            },
          });
        } else if (ehPacote) {
          const existente = await tx.avaliacaoItem.findUnique({
            where: {
              contratacaoId_pacoteId: {
                contratacaoId: contratacao.id,
                pacoteId: item.alvoId,
              },
            },
          });
          if (existente) {
            throw new ConflictException(`O pacote ${item.alvoId} já foi avaliado.`);
          }

          await tx.avaliacaoItem.create({
            data: {
              contratacaoId: contratacao.id,
              pacoteId: item.alvoId,
              autorId: usuarioId,
              nota: item.nota,
              comentario: item.comentario?.trim() || null,
            },
          });
        }
      }
    });

    if (temNotaCritica && this.notificacoes) {
      try {
        await this.notificacoes.notificar({
          usuarioId: contratacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.AVALIACAO_ITEM_CRITICA,
          titulo: 'Crítica recebida em serviço/pacote',
          mensagem: 'Um cliente avaliou um serviço/pacote com nota baixa (≤ 2). Veja no painel.',
          link: '/fornecedor/avaliacoes-itens',
        });
      } catch (err) {
        this.logger.warn(`Falha ao notificar crítica de contratação ${contratacao.id}: ${err instanceof Error ? err.message : 'erro'}`);
      }
    }

    return {
      sucesso: true,
      mensagem: 'Avaliação dos itens de contratação registrada com sucesso.',
      totalAvaliados: dto.itens.length,
    };
  }

  /**
   * Painel do fornecedor "Críticas e elogios".
   * Considera duplo-cego (só exibe avaliações onde a avaliação geral da contratação/pedido foi revelada).
   * Ordena os itens pelos que têm pior nota primeiro.
   */
  async obterPainelCriticasEElogios(
    usuarioId: string,
    filtro?: { itemId?: string; estrelas?: number },
  ) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      include: {
        itensAgora: true,
        servicos: true,
        pacotes: true,
      },
    });

    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem acessar o painel de críticas e elogios.');
    }

    const agora = new Date();
    const data30dAtras = new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000);
    const data60dAtras = new Date(agora.getTime() - 60 * 24 * 60 * 60 * 1000);

    const itensMap = new Map<string, { id: string; nome: string; tipo: 'AGORA' | 'SERVICO' | 'PACOTE' }>();
    for (const it of perfil.itensAgora) {
      itensMap.set(it.id, { id: it.id, nome: it.nome, tipo: 'AGORA' });
    }
    for (const s of perfil.servicos) {
      itensMap.set(s.id, { id: s.id, nome: s.titulo, tipo: 'SERVICO' });
    }
    for (const p of perfil.pacotes) {
      itensMap.set(p.id, { id: p.id, nome: p.nome, tipo: 'PACOTE' });
    }

    const alvoIds = Array.from(itensMap.keys());

    // Busca avaliações dos itens desse fornecedor
    const avaliacoes = await this.prisma.avaliacaoItem.findMany({
      where: {
        OR: [
          { itemAgoraId: { in: alvoIds } },
          { servicoId: { in: alvoIds } },
          { pacoteId: { in: alvoIds } },
        ],
        ocultadaEm: null,
      },
      include: {
        autor: { select: { id: true, nome: true } },
        pedidoAgora: {
          include: {
            avaliacoes: {
              where: { revelada: true, autorPapel: PerfilUsuario.ORGANIZADOR },
              select: { id: true },
            },
          },
        },
        contratacao: {
          include: {
            avaliacoes: {
              where: { revelada: true, autor: PapelAvaliacao.ORGANIZADOR },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    // Filtra pelo duplo-cego: só revela se a avaliação geral correspondente estiver revelada
    const reveladas = avaliacoes.filter((av) => {
      if (av.pedidoAgora) {
        return av.pedidoAgora.avaliacoes.length > 0;
      }
      if (av.contratacao) {
        return av.contratacao.avaliacoes.length > 0;
      }
      return true;
    });

    // Agrupa métricas por item
    const metricasPorAlvo = new Map<
      string,
      {
        notas: number[];
        notas30d: number[];
        notas60d: number[];
      }
    >();

    for (const id of alvoIds) {
      metricasPorAlvo.set(id, { notas: [], notas30d: [], notas60d: [] });
    }

    for (const av of reveladas) {
      const alvoId = av.itemAgoraId || av.servicoId || av.pacoteId;
      if (!alvoId) continue;

      const m = metricasPorAlvo.get(alvoId);
      if (m) {
        m.notas.push(av.nota);
        if (av.criadoEm >= data30dAtras) {
          m.notas30d.push(av.nota);
        } else if (av.criadoEm >= data60dAtras && av.criadoEm < data30dAtras) {
          m.notas60d.push(av.nota);
        }
      }
    }

    const resumoItens = Array.from(itensMap.values()).map((item) => {
      const dados = metricasPorAlvo.get(item.id)!;
      const total = dados.notas.length;
      const notaMedia =
        total > 0
          ? Number((dados.notas.reduce((acc, curr) => acc + curr, 0) / total).toFixed(1))
          : null;

      // Tendência
      const media30d =
        dados.notas30d.length > 0
          ? dados.notas30d.reduce((a, b) => a + b, 0) / dados.notas30d.length
          : null;
      const media60d =
        dados.notas60d.length > 0
          ? dados.notas60d.reduce((a, b) => a + b, 0) / dados.notas60d.length
          : null;

      let tendencia: 'SUBINDO' | 'DESCENDO' | 'ESTAVEL' | 'SEM_DADOS' = 'SEM_DADOS';
      if (media30d !== null && media60d !== null) {
        if (media30d > media60d + 0.1) tendencia = 'SUBINDO';
        else if (media30d < media60d - 0.1) tendencia = 'DESCENDO';
        else tendencia = 'ESTAVEL';
      }

      return {
        id: item.id,
        nome: item.nome,
        tipo: item.tipo,
        notaMedia,
        totalAvaliacoes: total,
        tendencia,
        mediaUltimos30d: media30d !== null ? Number(media30d.toFixed(1)) : null,
        mediaAnteriores30d: media60d !== null ? Number(media60d.toFixed(1)) : null,
      };
    });

    // Ordenação dos itens: PIOR nota primeiro, itens sem nota no final
    resumoItens.sort((a, b) => {
      if (a.notaMedia === null && b.notaMedia === null) return 0;
      if (a.notaMedia === null) return 1;
      if (b.notaMedia === null) return -1;
      return a.notaMedia - b.notaMedia;
    });

    // Comentários filtrados
    let comentariosFiltrados = reveladas.filter((av) => av.comentario !== null);

    if (filtro?.itemId) {
      comentariosFiltrados = comentariosFiltrados.filter(
        (av) =>
          av.itemAgoraId === filtro.itemId ||
          av.servicoId === filtro.itemId ||
          av.pacoteId === filtro.itemId,
      );
    }

    if (filtro?.estrelas !== undefined) {
      comentariosFiltrados = comentariosFiltrados.filter((av) => av.nota === filtro.estrelas);
    }

    const comentariosFormatados = comentariosFiltrados.map((av) => {
      const alvoId = av.itemAgoraId || av.servicoId || av.pacoteId || '';
      const alvoInfo = itensMap.get(alvoId);

      return {
        id: av.id,
        item: {
          id: alvoId,
          nome: alvoInfo?.nome ?? 'Item',
          tipo: alvoInfo?.tipo ?? 'AGORA',
        },
        nota: av.nota,
        comentario: av.comentario,
        autorNome: formatarNomePrimeiroEInicial(av.autor.nome),
        resposta: av.resposta,
        respondidaEm: av.respondidaEm,
        criadoEm: av.criadoEm,
      };
    });

    return {
      itens: resumoItens,
      comentarios: comentariosFormatados,
      totalComentarios: comentariosFormatados.length,
    };
  }

  /**
   * Resposta pública a um comentário pelo fornecedor (uma por avaliação, até 500 caracteres).
   */
  async responderComentario(usuarioId: string, avaliacaoId: string, resposta: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem responder comentários.');
    }

    const avaliacao = await this.prisma.avaliacaoItem.findUnique({
      where: { id: avaliacaoId },
      include: {
        itemAgora: { select: { perfilFornecedorId: true } },
        servico: { select: { perfilFornecedorId: true } },
        pacote: { select: { perfilFornecedorId: true } },
      },
    });

    if (!avaliacao) {
      throw new NotFoundException('Avaliação não encontrada.');
    }

    const fornecedorDoItem =
      avaliacao.itemAgora?.perfilFornecedorId ||
      avaliacao.servico?.perfilFornecedorId ||
      avaliacao.pacote?.perfilFornecedorId;

    if (fornecedorDoItem !== perfil.id) {
      throw new ForbiddenException('Você não tem permissão para responder a esta avaliação.');
    }

    if (avaliacao.resposta !== null) {
      throw new ConflictException('Esta avaliação já foi respondida anteriormente.');
    }

    const respostaLimpa = resposta.trim().slice(0, 500);

    const atualizada = await this.prisma.avaliacaoItem.update({
      where: { id: avaliacaoId },
      data: {
        resposta: respostaLimpa,
        respondidaEm: new Date(),
      },
    });

    return {
      sucesso: true,
      mensagem: 'Resposta publicada com sucesso.',
      resposta: atualizada.resposta,
      respondidaEm: atualizada.respondidaEm,
    };
  }

  /**
   * Agregados do item para cardápio do Agora e vitrine pública:
   * média, total, selo "Favorito da galera" (≥ 4,7 com ≥ 5 avaliações),
   * selo "Mais pedido" (top 3 em quantidade nos últimos 30 dias) e 3 comentários recentes.
   */
  async obterAgregadosItem(itemAgoraId: string): Promise<AgregadosItemAgora> {
    const item = await this.prisma.itemAgora.findUnique({
      where: { id: itemAgoraId },
      select: { id: true, perfilFornecedorId: true },
    });

    if (!item) {
      throw new NotFoundException('Item não encontrado.');
    }

    const agora = new Date();
    const data30dAtras = new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Avaliações reveladas deste item
    const avaliacoes = await this.prisma.avaliacaoItem.findMany({
      where: {
        itemAgoraId,
        ocultadaEm: null,
      },
      include: {
        autor: { select: { nome: true } },
        pedidoAgora: {
          include: {
            avaliacoes: {
              where: { revelada: true, autorPapel: PerfilUsuario.ORGANIZADOR },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    // Considera duplo-cego
    const reveladas = avaliacoes.filter(
      (a) => !a.pedidoAgora || a.pedidoAgora.avaliacoes.length > 0,
    );

    const notas = reveladas.map((a) => a.nota);
    const totalAvaliacoes = notas.length;
    const notaMedia =
      totalAvaliacoes > 0
        ? Number((notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
        : null;

    // Selo "Favorito da galera": nota ≥ 4,7 com ≥ 5 avaliações
    const seloFavoritoDaGalera =
      notaMedia !== null && notaMedia >= 4.7 && totalAvaliacoes >= 5;

    // Selo "Mais pedido": top 3 em quantidade de vendas do fornecedor nos últimos 30 dias
    const vendasPorItem = await this.prisma.itemPedidoAgora.groupBy({
      by: ['itemAgoraId'],
      where: {
        itemAgora: { perfilFornecedorId: item.perfilFornecedorId },
        pedido: {
          status: StatusPedidoAgora.CONCLUIDO,
          criadoEm: { gte: data30dAtras },
        },
        itemAgoraId: { not: null },
      },
      _sum: { quantidade: true },
      orderBy: { _sum: { quantidade: 'desc' } },
      take: 3,
    });

    const seloMaisPedido = vendasPorItem.some((v) => v.itemAgoraId === itemAgoraId);

    // 3 comentários mais recentes com nome formatado (primeiro nome + inicial)
    const comComentario = reveladas.filter((a) => a.comentario !== null).slice(0, 3);
    const comentariosRecentes = comComentario.map((a) => ({
      id: a.id,
      autor: formatarNomePrimeiroEInicial(a.autor.nome),
      nota: a.nota,
      comentario: a.comentario,
      resposta: a.resposta,
      criadoEm: a.criadoEm,
    }));

    return {
      itemAgoraId,
      notaMedia,
      totalAvaliacoes,
      seloFavoritoDaGalera,
      seloMaisPedido,
      comentariosRecentes,
    };
  }

  /**
   * Admin: oculta uma avaliação de item abusiva.
   */
  async ocultarAvaliacaoItem(id: string) {
    const avaliacao = await this.prisma.avaliacaoItem.findUnique({
      where: { id },
    });

    if (!avaliacao) {
      throw new NotFoundException('Avaliação não encontrada.');
    }

    const agora = new Date();
    const atualizada = await this.prisma.avaliacaoItem.update({
      where: { id },
      data: { ocultadaEm: agora },
    });

    return {
      sucesso: true,
      mensagem: 'Avaliação de item ocultada com sucesso pela moderação.',
      ocultadaEm: atualizada.ocultadaEm,
    };
  }

  /**
   * Admin: desoculta uma avaliação de item.
   */
  async desocultarAvaliacaoItem(id: string) {
    const avaliacao = await this.prisma.avaliacaoItem.findUnique({
      where: { id },
    });

    if (!avaliacao) {
      throw new NotFoundException('Avaliação não encontrada.');
    }

    await this.prisma.avaliacaoItem.update({
      where: { id },
      data: { ocultadaEm: null },
    });

    return {
      sucesso: true,
      mensagem: 'Avaliação de item desocultada com sucesso.',
    };
  }

  /**
   * Retorna o cardápio do fornecedor com todos os itens ativos e seus agregados,
   * permitindo ordenação por "mais_bem_avaliados".
   */
  async obterCardapioComAgregados(perfilFornecedorId: string, ordenacao?: string) {
    const itens = await this.prisma.itemAgora.findMany({
      where: {
        perfilFornecedorId,
        ativo: true,
      },
      orderBy: { nome: 'asc' },
    });

    const itensComAgregados = await Promise.all(
      itens.map(async (item) => {
        const agregados = await this.obterAgregadosItem(item.id);
        return {
          id: item.id,
          nome: item.nome,
          descricao: item.descricao,
          preco: item.preco.toFixed(2),
          categoria: item.categoria,
          tipo: item.tipo,
          unidade: item.unidade,
          fotoUrl: item.fotoUrl,
          tempoPreparoMin: item.tempoPreparoMin,
          estoqueDia: item.estoqueDia,
          horarios: item.horarios,
          vagasPorHorario: item.vagasPorHorario,
          notaMedia: agregados.notaMedia,
          totalAvaliacoes: agregados.totalAvaliacoes,
          seloMaisPedido: agregados.seloMaisPedido,
          seloFavoritoDaGalera: agregados.seloFavoritoDaGalera,
          comentariosRecentes: agregados.comentariosRecentes,
        };
      }),
    );

    if (ordenacao === 'mais_bem_avaliados') {
      itensComAgregados.sort((a, b) => {
        const notaA = a.notaMedia ?? 0;
        const notaB = b.notaMedia ?? 0;
        if (notaB !== notaA) return notaB - notaA;
        return b.totalAvaliacoes - a.totalAvaliacoes;
      });
    }

    return itensComAgregados;
  }
}
