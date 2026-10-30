import { Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  TipoNotificacao,
  type Notificacao,
} from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import type { FiltroNotificacoesDto } from '../dto/filtro-notificacoes.dto';
import {
  NotificacoesRepository,
  type NotificacaoProjetada,
} from '../repository/notificacoes.repository';

export interface CriarNotificacaoParams {
  usuarioId: string;
  tipo: TipoNotificacao;
  titulo: string;
  mensagem: string;
  link: string;
}

export interface ContagemNotificacoesResposta {
  naoLidas: number;
}

@Injectable()
export class NotificacoesService {
  constructor(private readonly notificacoesRepo: NotificacoesRepository) {}

  async notificar(
    params: CriarNotificacaoParams,
    tx?: Prisma.TransactionClient,
  ): Promise<Notificacao> {
    return this.notificacoesRepo.criar(
      {
        usuarioId: params.usuarioId,
        tipo: params.tipo,
        titulo: params.titulo,
        mensagem: params.mensagem,
        link: params.link,
      },
      tx,
    );
  }

  async listar(
    usuarioId: string,
    filtro: FiltroNotificacoesDto,
  ): Promise<RespostaPaginada<NotificacaoProjetada>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.notificacoesRepo.listar(usuarioId, filtro.naoLidas, skip, porPagina),
      this.notificacoesRepo.contar(usuarioId, filtro.naoLidas),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  temNaoLida(usuarioId: string, tipo: TipoNotificacao, link: string): Promise<boolean> {
    return this.notificacoesRepo.existeNaoLida(usuarioId, tipo, link);
  }

  async obterContagem(usuarioId: string): Promise<ContagemNotificacoesResposta> {
    const naoLidas = await this.notificacoesRepo.contarNaoLidas(usuarioId);
    return { naoLidas };
  }

  async marcarComoLida(usuarioId: string, id: string): Promise<void> {
    const notificacao = await this.notificacoesRepo.buscarPorId(id);
    if (!notificacao || notificacao.usuarioId !== usuarioId) {
      throw new NotFoundException('Notificação não encontrada');
    }

    if (notificacao.lidaEm !== null) {
      return;
    }

    await this.notificacoesRepo.marcarComoLida(id);
  }

  async marcarTodasComoLidas(usuarioId: string): Promise<void> {
    await this.notificacoesRepo.marcarTodasComoLidas(usuarioId);
  }
}
