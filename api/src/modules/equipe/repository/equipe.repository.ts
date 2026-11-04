import { Injectable } from '@nestjs/common';
import { PerfilUsuario, Prisma, StatusMembro } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const OCUPAM_VAGA = [StatusMembro.CONVIDADO, StatusMembro.ATIVO];

const SELECT_EVENTO_EQUIPE = {
  id: true,
  nome: true,
  organizadorId: true,
  status: true,
  organizador: { select: { nome: true, fotoUrl: true } },
} as const satisfies Prisma.EventoSelect;

export type EventoParaEquipe = Prisma.EventoGetPayload<{ select: typeof SELECT_EVENTO_EQUIPE }>;

@Injectable()
export class EquipeRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarEvento(eventoId: string): Promise<EventoParaEquipe | null> {
    return this.prisma.evento.findUnique({ where: { id: eventoId }, select: SELECT_EVENTO_EQUIPE });
  }

  /** Só contas de ORGANIZADOR podem ser convidadas; qualquer outra coisa conta como "não existe". */
  buscarOrganizadorPorEmail(email: string): Promise<{ id: string } | null> {
    return this.prisma.usuario.findFirst({
      where: { email, perfil: PerfilUsuario.ORGANIZADOR },
      select: { id: true },
    });
  }

  buscarMembro(eventoId: string, usuarioId: string) {
    return this.prisma.membroEvento.findUnique({ where: { eventoId_usuarioId: { eventoId, usuarioId } } });
  }

  ehMembroAtivo(eventoId: string, usuarioId: string): Promise<boolean> {
    return this.prisma.membroEvento
      .findFirst({ where: { eventoId, usuarioId, status: StatusMembro.ATIVO }, select: { id: true } })
      .then((m) => m !== null);
  }

  contarVagasOcupadas(eventoId: string): Promise<number> {
    return this.prisma.membroEvento.count({ where: { eventoId, status: { in: OCUPAM_VAGA } } });
  }

  /** Cria o convite ou o reabre (RECUSADO/REMOVIDO → CONVIDADO). */
  convidar(eventoId: string, usuarioId: string, agora: Date) {
    return this.prisma.membroEvento.upsert({
      where: { eventoId_usuarioId: { eventoId, usuarioId } },
      create: { eventoId, usuarioId, status: StatusMembro.CONVIDADO, convidadoEm: agora },
      update: { status: StatusMembro.CONVIDADO, convidadoEm: agora, respondidoEm: null },
    });
  }

  listarDoEvento(eventoId: string, apenasAtivos: boolean) {
    return this.prisma.membroEvento.findMany({
      where: { eventoId, status: { in: apenasAtivos ? [StatusMembro.ATIVO] : OCUPAM_VAGA } },
      select: { id: true, status: true, convidadoEm: true, respondidoEm: true, usuario: { select: { id: true, nome: true, email: true, fotoUrl: true } } },
      orderBy: { convidadoEm: 'asc' },
    });
  }

  listarConvitesPendentes(usuarioId: string) {
    return this.prisma.membroEvento.findMany({
      where: { usuarioId, status: StatusMembro.CONVIDADO },
      select: {
        id: true,
        convidadoEm: true,
        evento: { select: { id: true, nome: true, data: true, cidade: true, uf: true, organizador: { select: { nome: true } } } },
      },
      orderBy: { convidadoEm: 'desc' },
    });
  }

  responderConvite(id: string, usuarioId: string, status: 'ATIVO' | 'RECUSADO', agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.membroEvento.updateMany({
      where: { id, usuarioId, status: StatusMembro.CONVIDADO },
      data: { status, respondidoEm: agora },
    });
  }

  remover(eventoId: string, membroId: string, agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.membroEvento.updateMany({
      where: { id: membroId, eventoId, status: { in: OCUPAM_VAGA } },
      data: { status: StatusMembro.REMOVIDO, respondidoEm: agora },
    });
  }

  sair(eventoId: string, usuarioId: string, agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.membroEvento.updateMany({
      where: { eventoId, usuarioId, status: StatusMembro.ATIVO },
      data: { status: StatusMembro.REMOVIDO, respondidoEm: agora },
    });
  }

  listarEventosDaEquipe(usuarioId: string) {
    return this.prisma.membroEvento.findMany({
      where: { usuarioId, status: StatusMembro.ATIVO },
      select: {
        evento: {
          select: { id: true, nome: true, data: true, cidade: true, uf: true, status: true, organizador: { select: { nome: true } } },
        },
      },
      orderBy: { evento: { data: 'asc' } },
    });
  }
}
