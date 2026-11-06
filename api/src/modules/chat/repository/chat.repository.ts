import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { AnexoProcessado } from '../service/armazenamento-anexos.service';

const SELECT_CONTEXTO = {
  id: true,
  evento: { select: { id: true, nome: true, organizadorId: true, status: true, organizador: { select: { nome: true, fotoUrl: true } } } },
  perfilFornecedor: { select: { usuarioId: true, nomeComercial: true, logoUrl: true, usuario: { select: { fotoUrl: true } } } },
} as const satisfies Prisma.SolicitacaoSelect;

export type ContextoConversa = Prisma.SolicitacaoGetPayload<{ select: typeof SELECT_CONTEXTO }>;

export type MensagemComAnexos = Prisma.MensagemGetPayload<{
  include: { anexos: true };
}>;

@Injectable()
export class ChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarContexto(solicitacaoId: string): Promise<ContextoConversa | null> {
    return this.prisma.solicitacao.findUnique({ where: { id: solicitacaoId }, select: SELECT_CONTEXTO });
  }

  criar(solicitacaoId: string, autorId: string, texto: string | null): Promise<MensagemComAnexos> {
    return this.criarComAnexos(solicitacaoId, autorId, texto, []);
  }

  criarComAnexos(
    solicitacaoId: string,
    autorId: string,
    texto: string | null,
    anexos: AnexoProcessado[],
  ): Promise<MensagemComAnexos> {
    return this.prisma.mensagem.create({
      data: {
        solicitacaoId,
        autorId,
        texto,
        anexos: {
          create: anexos.map((a) => ({
            tipo: a.tipo,
            nomeOriginal: a.nomeOriginal,
            arquivo: a.arquivoNome,
            miniatura: a.miniaturaNome,
            mimeType: a.mimeType,
            tamanho: a.tamanho,
            largura: a.largura,
            altura: a.altura,
          })),
        },
      },
      include: {
        anexos: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  existeNaConversa(solicitacaoId: string, mensagemId: string): Promise<boolean> {
    return this.prisma.mensagem
      .findFirst({ where: { id: mensagemId, solicitacaoId }, select: { id: true } })
      .then((m) => m !== null);
  }

  /** Página decrescente (mais novas primeiro); o chamador inverte para exibir. */
  listarAntesDe(solicitacaoId: string, antes: string | undefined, take: number): Promise<MensagemComAnexos[]> {
    return this.prisma.mensagem.findMany({
      where: { solicitacaoId },
      orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
      take,
      ...(antes ? { cursor: { id: antes }, skip: 1 } : {}),
      include: {
        anexos: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  marcarLidas(solicitacaoId: string, leitorId: string, agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.mensagem.updateMany({
      where: { solicitacaoId, autorId: { not: leitorId }, lidaEm: null },
      data: { lidaEm: agora },
    });
  }

  buscarAnexoPorId(anexoId: string) {
    return this.prisma.anexoMensagem.findUnique({
      where: { id: anexoId },
      include: {
        mensagem: {
          select: {
            id: true,
            solicitacaoId: true,
            autorId: true,
            ocultadaEm: true,
          },
        },
      },
    });
  }

  buscarAnexosDoUsuario(usuarioId: string) {
    return this.prisma.anexoMensagem.findMany({
      where: { mensagem: { autorId: usuarioId } },
      select: {
        arquivo: true,
        miniatura: true,
      },
    });
  }
}
