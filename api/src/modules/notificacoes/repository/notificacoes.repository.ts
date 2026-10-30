import { Injectable } from '@nestjs/common';
import { Prisma, type Notificacao, type TipoNotificacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const SELECAO_NOTIFICACAO = {
  id: true,
  tipo: true,
  titulo: true,
  mensagem: true,
  link: true,
  lidaEm: true,
  criadoEm: true,
} as const satisfies Prisma.NotificacaoSelect;

export type NotificacaoProjetada = Prisma.NotificacaoGetPayload<{
  select: typeof SELECAO_NOTIFICACAO;
}>;

@Injectable()
export class NotificacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(
    dados: Prisma.NotificacaoUncheckedCreateInput,
    tx?: Prisma.TransactionClient,
  ): Promise<Notificacao> {
    const client = tx ?? this.prisma;
    return client.notificacao.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Notificacao | null> {
    return this.prisma.notificacao.findUnique({
      where: { id },
    });
  }

  listar(
    usuarioId: string,
    naoLidas: boolean | undefined,
    skip: number,
    take: number,
  ): Promise<NotificacaoProjetada[]> {
    return this.prisma.notificacao.findMany({
      where: {
        usuarioId,
        ...(naoLidas ? { lidaEm: null } : {}),
      },
      select: SELECAO_NOTIFICACAO,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contar(usuarioId: string, naoLidas: boolean | undefined): Promise<number> {
    return this.prisma.notificacao.count({
      where: {
        usuarioId,
        ...(naoLidas ? { lidaEm: null } : {}),
      },
    });
  }

  existeNaoLida(usuarioId: string, tipo: TipoNotificacao, link: string): Promise<boolean> {
    return this.prisma.notificacao
      .findFirst({ where: { usuarioId, tipo, link, lidaEm: null }, select: { id: true } })
      .then((n) => n !== null);
  }

  contarNaoLidas(usuarioId: string): Promise<number> {
    return this.prisma.notificacao.count({
      where: {
        usuarioId,
        lidaEm: null,
      },
    });
  }

  marcarComoLida(id: string, agora: Date = new Date()): Promise<Notificacao> {
    return this.prisma.notificacao.update({
      where: { id },
      data: { lidaEm: agora },
    });
  }

  marcarTodasComoLidas(
    usuarioId: string,
    agora: Date = new Date(),
  ): Promise<Prisma.BatchPayload> {
    return this.prisma.notificacao.updateMany({
      where: {
        usuarioId,
        lidaEm: null,
      },
      data: { lidaEm: agora },
    });
  }
}
