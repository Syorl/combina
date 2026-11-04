import { Injectable } from '@nestjs/common';
import { Prisma, type Mensagem } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const SELECT_CONTEXTO = {
  id: true,
  evento: { select: { nome: true, organizadorId: true, status: true, organizador: { select: { nome: true, fotoUrl: true } } } },
  perfilFornecedor: { select: { usuarioId: true, nomeComercial: true, logoUrl: true, usuario: { select: { fotoUrl: true } } } },
} as const satisfies Prisma.SolicitacaoSelect;

export type ContextoConversa = Prisma.SolicitacaoGetPayload<{ select: typeof SELECT_CONTEXTO }>;

@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarContexto(solicitacaoId: string): Promise<ContextoConversa | null> {
    return this.prisma.solicitacao.findUnique({ where: { id: solicitacaoId }, select: SELECT_CONTEXTO });
  }

  criar(solicitacaoId: string, autorId: string, texto: string): Promise<Mensagem> {
    return this.prisma.mensagem.create({ data: { solicitacaoId, autorId, texto } });
  }

  existeNaConversa(solicitacaoId: string, mensagemId: string): Promise<boolean> {
    return this.prisma.mensagem
      .findFirst({ where: { id: mensagemId, solicitacaoId }, select: { id: true } })
      .then((m) => m !== null);
  }

  /** Página decrescente (mais novas primeiro); o chamador inverte para exibir. */
  listarAntesDe(solicitacaoId: string, antes: string | undefined, take: number): Promise<Mensagem[]> {
    return this.prisma.mensagem.findMany({
      where: { solicitacaoId },
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
      take,
      ...(antes ? { cursor: { id: antes }, skip: 1 } : {}),
    });
  }

  marcarLidas(solicitacaoId: string, leitorId: string, agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.mensagem.updateMany({
      where: { solicitacaoId, autorId: { not: leitorId }, lidaEm: null },
      data: { lidaEm: agora },
    });
  }
}
