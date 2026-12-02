import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  PapelAvaliacao,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  TipoNotificacao,
  type Avaliacao,
} from '../../../generated/prisma/client';
import type { PaginacaoDto, RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarAvaliacaoDto } from '../dto/criar-avaliacao.dto';
import { ResponderAvaliacaoDto } from '../dto/responder-avaliacao.dto';
import { validarEtiquetasContratacao } from '../utils/etiquetas-reputacao';
import {
  AvaliacoesRepository,
  type AvaliacaoDoFornecedor,
  type IndicadoresAvaliacoes,
} from '../repository/avaliacoes.repository';

export interface RespostaAvaliacoesComIndicadores
  extends RespostaPaginada<AvaliacaoDoFornecedor> {
  indicadores: IndicadoresAvaliacoes;
}

@Injectable()
export class AvaliacoesService {
  constructor(
    private readonly avaliacoes: AvaliacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly prisma: PrismaService,
    private readonly notificacoes?: NotificacoesService,
  ) {}

  async criar(
    usuarioId: string,
    contratacaoId: string,
    dto: CriarAvaliacaoDto,
  ): Promise<Avaliacao> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      select: {
        id: true,
        status: true,
        evento: {
          select: {
            organizadorId: true,
            data: true,
            nome: true,
          },
        },
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
            nomeComercial: true,
          },
        },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    let autor: PapelAvaliacao;
    if (contratacao.evento.organizadorId === usuarioId) {
      autor = PapelAvaliacao.ORGANIZADOR;
    } else if (contratacao.perfilFornecedor.usuarioId === usuarioId) {
      autor = PapelAvaliacao.FORNECEDOR;
    } else {
      throw new NotFoundException('Contratação não encontrada');
    }

    if (contratacao.status !== StatusContratacao.ATIVA) {
      throw new BadRequestException('Apenas contratações ativas podem ser avaliadas');
    }

    const agora = new Date();
    if (!contratacao.evento.data || agora <= contratacao.evento.data) {
      throw new BadRequestException('Avaliações só podem ser feitas após a data do evento');
    }

    const existente = await this.avaliacoes.buscarPorContratacaoEAutor(contratacaoId, autor);
    if (existente) {
      throw new ConflictException('Você já avaliou esta contratação');
    }

    const validacaoEtiquetas = validarEtiquetasContratacao(autor, dto.etiquetas);
    if (!validacaoEtiquetas.valido) {
      throw new BadRequestException(validacaoEtiquetas.motivo);
    }
    const etiquetas = validacaoEtiquetas.sanitizadas;

    // Validação dos 5 critérios ou nota geral
    const tem5Criterios =
      dto.qualidade !== undefined &&
      dto.pontualidade !== undefined &&
      dto.comunicacao !== undefined &&
      dto.cumpriuProposta !== undefined &&
      dto.custoBeneficio !== undefined;

    let notaGeral: number;
    let qualidade: number | null = dto.qualidade ?? null;
    let pontualidade: number | null = dto.pontualidade ?? null;
    let comunicacao: number | null = dto.comunicacao ?? null;
    let cumpriuProposta: number | null = dto.cumpriuProposta ?? null;
    let custoBeneficio: number | null = dto.custoBeneficio ?? null;

    if (tem5Criterios) {
      const soma =
        dto.qualidade! +
        dto.pontualidade! +
        dto.comunicacao! +
        dto.cumpriuProposta! +
        dto.custoBeneficio!;
      notaGeral = Number((soma / 5).toFixed(1));
    } else if (dto.nota !== undefined) {
      notaGeral = Number(Number(dto.nota).toFixed(1));
      qualidade = qualidade ?? Math.round(notaGeral);
      pontualidade = pontualidade ?? Math.round(notaGeral);
      comunicacao = comunicacao ?? Math.round(notaGeral);
      cumpriuProposta = cumpriuProposta ?? Math.round(notaGeral);
      custoBeneficio = custoBeneficio ?? Math.round(notaGeral);
    } else {
      throw new BadRequestException('Informe os 5 critérios de avaliação ou a nota geral.');
    }

    // Verificar se a outra parte já avaliou
    const outroPapel =
      autor === PapelAvaliacao.ORGANIZADOR
        ? PapelAvaliacao.FORNECEDOR
        : PapelAvaliacao.ORGANIZADOR;
    const avaliacaoOutraParte = await this.avaliacoes.buscarPorContratacaoEAutor(
      contratacaoId,
      outroPapel,
    );

    const executar = this.prisma?.$transaction
      ? <T>(cb: (tx: any) => Promise<T>): Promise<T> => this.prisma.$transaction(cb)
      : <T>(cb: (tx: any) => Promise<T>): Promise<T> => cb(this.prisma);

    return executar(async (tx) => {
      const chamarCriar = (dados: Prisma.AvaliacaoUncheckedCreateInput) => {
        if (tx && tx !== this.prisma) {
          return this.avaliacoes.criar(dados, tx);
        }
        return this.avaliacoes.criar(dados);
      };

      const chamarAtualizar = (id: string, dados: Prisma.AvaliacaoUncheckedUpdateInput) => {
        if (tx && tx !== this.prisma) {
          return this.avaliacoes.atualizar(id, dados, tx);
        }
        return this.avaliacoes.atualizar(id, dados);
      };

      if (!tem5Criterios) {
        // Avaliações antigas (nota única) continuam válidas como nota geral, já reveladas
        const nova = await chamarCriar({
          contratacaoId,
          autor,
          nota: notaGeral,
          qualidade,
          pontualidade,
          comunicacao,
          cumpriuProposta,
          custoBeneficio,
          ...(etiquetas.length > 0 ? { etiquetas } : {}),
          comentario: dto.comentario?.trim() || null,
          revelada: true,
          reveladaEm: agora,
          ocultaAte: null,
        });
        return { ...nova, nota: Number(nova.nota) as any };
      }

      if (avaliacaoOutraParte) {
        // Ambas as partes avaliaram: revelação simultânea!
        await chamarAtualizar(
          avaliacaoOutraParte.id,
          {
            revelada: true,
            reveladaEm: agora,
            ocultaAte: null,
          },
        );

        const nova = await chamarCriar({
          contratacaoId,
          autor,
          nota: notaGeral,
          qualidade,
          pontualidade,
          comunicacao,
          cumpriuProposta,
          custoBeneficio,
          ...(etiquetas.length > 0 ? { etiquetas } : {}),
          comentario: dto.comentario?.trim() || null,
          revelada: true,
          reveladaEm: agora,
          ocultaAte: null,
        });

        // Notificar ambas as partes
        if (this.notificacoes) {
          await Promise.all([
            this.notificacoes.notificar(
              {
                usuarioId: contratacao.evento.organizadorId,
                tipo: TipoNotificacao.AVALIACOES_REVELADAS,
                titulo: 'Avaliações mútuas reveladas!',
                mensagem: `As avaliações do evento "${contratacao.evento.nome}" foram reveladas.`,
                link: `/eventos/${contratacao.evento.organizadorId}`,
              },
              tx,
            ),
            this.notificacoes.notificar(
              {
                usuarioId: contratacao.perfilFornecedor.usuarioId,
                tipo: TipoNotificacao.AVALIACOES_REVELADAS,
                titulo: 'Avaliações mútuas reveladas!',
                mensagem: `As avaliações do evento "${contratacao.evento.nome}" foram reveladas.`,
                link: `/fornecedor/avaliacoes`,
              },
              tx,
            ),
          ]);
        }

        return { ...nova, nota: Number(nova.nota) as any };
      }

      // Primeira avaliação com 5 critérios: oculta por 14 dias (Double-Blind)
      const ocultaAte = new Date(agora.getTime() + 14 * 24 * 60 * 60 * 1000);
      const nova = await chamarCriar({
        contratacaoId,
        autor,
        nota: notaGeral,
        qualidade,
        pontualidade,
        comunicacao,
        cumpriuProposta,
        custoBeneficio,
        ...(etiquetas.length > 0 ? { etiquetas } : {}),
        comentario: dto.comentario?.trim() || null,
        revelada: false,
        ocultaAte,
        reveladaEm: null,
      });

      // Notificar a outra parte que ela recebeu uma avaliação
      if (this.notificacoes) {
        const destinatarioId =
          autor === PapelAvaliacao.ORGANIZADOR
            ? contratacao.perfilFornecedor.usuarioId
            : contratacao.evento.organizadorId;

        await this.notificacoes.notificar(
          {
            usuarioId: destinatarioId,
            tipo: TipoNotificacao.AVALIACAO_RECEBIDA,
            titulo: 'Você recebeu uma nova avaliação!',
            mensagem:
              'A outra parte enviou uma avaliação. Envie a sua para revelar ambas simultaneamente, ou aguarde até 14 dias.',
            link: '/avaliacoes',
          },
          tx,
        );
      }

      return { ...nova, nota: Number(nova.nota) as any };
    });
  }

  async responder(
    usuarioId: string,
    avaliacaoId: string,
    dto: ResponderAvaliacaoDto,
  ): Promise<Avaliacao> {
    const avaliacao = await this.avaliacoes.buscarPorId(avaliacaoId);
    if (!avaliacao) {
      throw new NotFoundException('Avaliação não encontrada.');
    }

    if (avaliacao.contratacao.perfilFornecedor.usuarioId !== usuarioId) {
      throw new NotFoundException('Avaliação não encontrada.');
    }

    if (avaliacao.autor !== PapelAvaliacao.ORGANIZADOR) {
      throw new BadRequestException('Apenas avaliações feitas por organizadores podem ser respondidas.');
    }

    if (!avaliacao.revelada) {
      throw new BadRequestException('A avaliação ainda não foi revelada.');
    }

    if (avaliacao.resposta) {
      throw new ConflictException('Esta avaliação já possui uma resposta.');
    }

    const agora = new Date();
    const atualizada = await this.avaliacoes.atualizar(avaliacao.id, {
      resposta: dto.resposta.trim(),
      respondidaEm: agora,
    });

    // Notificar o organizador
    if (this.notificacoes) {
      await this.notificacoes.notificar({
        usuarioId: avaliacao.contratacao.evento.organizadorId,
        tipo: TipoNotificacao.AVALIACAO_RESPONDIDA,
        titulo: 'Resposta à sua avaliação',
        mensagem: `O fornecedor respondeu à sua avaliação no evento "${avaliacao.contratacao.evento.nome}".`,
        link: `/eventos/${avaliacao.contratacao.evento.id}`,
      });
    }

    return atualizada;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async revelarAvaliacoesExpiradas(): Promise<number> {
    const agora = new Date();
    const expiradas = await this.avaliacoes.buscarExpiradasParaRevelar(agora);

    if (expiradas.length === 0) {
      return 0;
    }

    for (const av of expiradas) {
      await this.prisma.$transaction(async (tx) => {
        await this.avaliacoes.atualizar(
          av.id,
          {
            revelada: true,
            reveladaEm: agora,
            ocultaAte: null,
          },
          tx,
        );

        // Notificar organizador e fornecedor
        const organizadorId = av.contratacao.evento.organizadorId;
        const fornecedorUsuarioId = av.contratacao.perfilFornecedor.usuarioId;

        if (this.notificacoes) {
          await Promise.all([
            this.notificacoes.notificar(
              {
                usuarioId: organizadorId,
                tipo: TipoNotificacao.AVALIACOES_REVELADAS,
                titulo: 'Avaliação revelada!',
                mensagem: `O prazo de 14 dias expirou e as avaliações do evento "${av.contratacao.evento.nome}" foram reveladas.`,
                link: `/eventos`,
              },
              tx,
            ),
            this.notificacoes.notificar(
              {
                usuarioId: fornecedorUsuarioId,
                tipo: TipoNotificacao.AVALIACOES_REVELADAS,
                titulo: 'Avaliação revelada!',
                mensagem: `O prazo de 14 dias expirou e as avaliações do evento "${av.contratacao.evento.nome}" foram reveladas.`,
                link: `/fornecedor/avaliacoes`,
              },
              tx,
            ),
          ]);
        }
      });
    }

    return expiradas.length;
  }

  async listarPorFornecedor(
    fornecedorId: string,
    paginacao: PaginacaoDto,
  ): Promise<RespostaAvaliacoesComIndicadores> {
    const perfil =
      (await this.prisma?.perfilFornecedor?.findFirst?.({
        where: {
          OR: [{ id: fornecedorId }, { usuarioId: fornecedorId }],
        },
      })) ?? (await this.fornecedores.buscarPorId(fornecedorId));

    if (!perfil || perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new NotFoundException('Fornecedor não encontrado');
    }

    const pagina = paginacao.pagina ?? 1;
    const porPagina = paginacao.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total, indicadores] = await Promise.all([
      this.avaliacoes.listarPorFornecedor(perfil.id, skip, porPagina),
      this.avaliacoes.contarPorFornecedor(perfil.id),
      this.avaliacoes.obterIndicadoresFornecedor
        ? this.avaliacoes.obterIndicadoresFornecedor(perfil.id)
        : Promise.resolve({
            notaMedia: null,
            totalAvaliacoes: 0,
            percentualRecomendacao: null,
            mediasPorCriterio: {
              qualidade: null,
              pontualidade: null,
              comunicacao: null,
              cumpriuProposta: null,
              custoBeneficio: null,
            },
            distribuicaoNotas: {
              estrela5: 0,
              estrela4: 0,
              estrela3: 0,
              estrela2: 0,
              estrela1: 0,
            },
            seloExcelencia: false,
          }),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
      indicadores,
    };
  }

  async listarPorContratacao(usuarioId: string, contratacaoId: string): Promise<Avaliacao[]> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: { select: { organizadorId: true } },
        perfilFornecedor: { select: { usuarioId: true } },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const ehOrganizador = contratacao.evento.organizadorId === usuarioId;
    const ehFornecedor = contratacao.perfilFornecedor.usuarioId === usuarioId;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Contratação não encontrada');
    }

    const avaliacoes = await this.avaliacoes.buscarPorContratacao(contratacaoId);

    return avaliacoes.filter((a) => {
      // Avaliações ocultadas pela moderação nunca saem na listagem (nem comentário nem motivoOcultacao).
      if (a.ocultadaEm !== null && a.ocultadaEm !== undefined) return false;
      if (a.revelada) return true;
      if (ehOrganizador && a.autor === PapelAvaliacao.ORGANIZADOR) return true;
      if (ehFornecedor && a.autor === PapelAvaliacao.FORNECEDOR) return true;
      return false;
    });
  }
}
