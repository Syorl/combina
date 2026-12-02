import { Injectable } from '@nestjs/common';
import {
  PapelAvaliacao,
  PerfilUsuario,
  StatusAprovacaoFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { rotuloEtiqueta } from '../utils/etiquetas-reputacao';

export const MINIMO_AVALIACOES_EXIBIR_NOTA = 3;

export interface EtiquetaFrequencia {
  codigo: string;
  rotulo: string;
  total: number;
}

export interface DistribuicaoEstrelas {
  estrela5: number;
  estrela4: number;
  estrela3: number;
  estrela2: number;
  estrela1: number;
}

export interface ResumoNotaSimples {
  notaMedia: number | null;
  totalAvaliacoes: number;
  novoNoCombina: boolean;
}

export interface DadosReputacaoCalculada {
  media: number | null;
  total: number;
  novoNoCombina: boolean;
  etiquetasTop: EtiquetaFrequencia[];
  distribuicao: DistribuicaoEstrelas;
  totalContratacoes: number;
  totalAgora: number;
}

interface ItemNotaEtiquetas {
  nota: number;
  etiquetas: string[];
}

export function agregarReputacao(
  itensContratacao: ItemNotaEtiquetas[],
  itensAgora: ItemNotaEtiquetas[],
): DadosReputacaoCalculada {
  const todos = [...itensContratacao, ...itensAgora];
  const total = todos.length;
  const novoNoCombina = total < MINIMO_AVALIACOES_EXIBIR_NOTA;

  const soma = todos.reduce((acc, item) => acc + item.nota, 0);
  const media = !novoNoCombina ? Number((soma / total).toFixed(1)) : null;

  const distribuicao: DistribuicaoEstrelas = {
    estrela5: 0,
    estrela4: 0,
    estrela3: 0,
    estrela2: 0,
    estrela1: 0,
  };

  const contagemEtiquetas = new Map<string, number>();

  for (const item of todos) {
    const arredondada = Math.round(item.nota);
    if (arredondada >= 5) distribuicao.estrela5 += 1;
    else if (arredondada === 4) distribuicao.estrela4 += 1;
    else if (arredondada === 3) distribuicao.estrela3 += 1;
    else if (arredondada === 2) distribuicao.estrela2 += 1;
    else distribuicao.estrela1 += 1;

    for (const codigo of item.etiquetas) {
      contagemEtiquetas.set(codigo, (contagemEtiquetas.get(codigo) ?? 0) + 1);
    }
  }

  const etiquetasTop: EtiquetaFrequencia[] = [...contagemEtiquetas.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([codigo, contagem]) => ({
      codigo,
      rotulo: rotuloEtiqueta(codigo),
      total: contagem,
    }));

  return {
    media,
    total,
    novoNoCombina,
    etiquetasTop,
    distribuicao,
    totalContratacoes: itensContratacao.length,
    totalAgora: itensAgora.length,
  };
}

@Injectable()
export class ReputacaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarUsuarioComFornecedor(usuarioId: string) {
    return this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        perfil: true,
        criadoEm: true,
        perfilFornecedor: {
          select: {
            id: true,
            statusAprovacao: true,
          },
        },
      },
    });
  }

  buscarPerfilFornecedorPublico(idOuUsuarioId: string) {
    return this.prisma.perfilFornecedor.findFirst({
      where: {
        OR: [{ id: idOuUsuarioId }, { usuarioId: idOuUsuarioId }],
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
      select: {
        id: true,
        usuarioId: true,
        usuario: {
          select: {
            criadoEm: true,
          },
        },
      },
    });
  }

  buscarPerfilFornecedorPorUsuarioId(usuarioId: string) {
    return this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      select: { id: true },
    });
  }

  /**
   * Verifica se o fornecedor tem vínculo legítimo com o cliente (solicitação, contratação,
   * pedido do Agora ou chamado do Agora respondido) para evitar IDOR.
   */
  async fornecedorTemVinculoComCliente(
    perfilFornecedorId: string,
    clienteUsuarioId: string,
  ): Promise<boolean> {
    const [solicitacao, contratacao, pedidoAgora, respostaChamado] = await Promise.all([
      this.prisma.solicitacao.findFirst({
        where: {
          perfilFornecedorId,
          evento: { organizadorId: clienteUsuarioId },
        },
        select: { id: true },
      }),
      this.prisma.contratacao.findFirst({
        where: {
          perfilFornecedorId,
          evento: { organizadorId: clienteUsuarioId },
        },
        select: { id: true },
      }),
      this.prisma.pedidoAgora.findFirst({
        where: {
          perfilFornecedorId,
          clienteId: clienteUsuarioId,
        },
        select: { id: true },
      }),
      this.prisma.respostaChamadoAgora.findFirst({
        where: {
          perfilFornecedorId,
          chamado: { clienteId: clienteUsuarioId },
        },
        select: { id: true },
      }),
    ]);

    return Boolean(solicitacao || contratacao || pedidoAgora || respostaChamado);
  }

  async calcularReputacaoCliente(organizadorId: string): Promise<DadosReputacaoCalculada> {
    const [avaliacoesContratacao, avaliacoesAgora] = await Promise.all([
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { evento: { organizadorId } },
          autor: PapelAvaliacao.FORNECEDOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          etiquetas: true,
        },
      }),
      this.prisma.avaliacaoAgora.findMany({
        where: {
          pedido: { clienteId: organizadorId },
          autorPapel: PerfilUsuario.FORNECEDOR,
          revelada: true,
        },
        select: {
          nota: true,
          etiquetas: true,
        },
      }),
    ]);

    return agregarReputacao(
      avaliacoesContratacao.map((a) => ({
        nota: Number(a.nota),
        etiquetas: a.etiquetas ?? [],
      })),
      avaliacoesAgora.map((a) => ({
        nota: a.nota,
        etiquetas: a.etiquetas.map(String),
      })),
    );
  }

  async calcularReputacaoFornecedor(perfilFornecedorId: string): Promise<DadosReputacaoCalculada> {
    const [avaliacoesContratacao, avaliacoesAgora] = await Promise.all([
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId },
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          etiquetas: true,
        },
      }),
      this.prisma.avaliacaoAgora.findMany({
        where: {
          pedido: { perfilFornecedorId },
          autorPapel: PerfilUsuario.ORGANIZADOR,
          revelada: true,
        },
        select: {
          nota: true,
          etiquetas: true,
        },
      }),
    ]);

    return agregarReputacao(
      avaliacoesContratacao.map((a) => ({
        nota: Number(a.nota),
        etiquetas: a.etiquetas ?? [],
      })),
      avaliacoesAgora.map((a) => ({
        nota: a.nota,
        etiquetas: a.etiquetas.map(String),
      })),
    );
  }

  async obterResumosClientesEmLote(
    organizadorIds: string[],
  ): Promise<Map<string, ResumoNotaSimples>> {
    const unicos = [...new Set(organizadorIds.filter(Boolean))];
    const mapa = new Map<string, ResumoNotaSimples>();
    if (unicos.length === 0) return mapa;

    const [avaliacoesContratacao, avaliacoesAgora] = await Promise.all([
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { evento: { organizadorId: { in: unicos } } },
          autor: PapelAvaliacao.FORNECEDOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          contratacao: { select: { evento: { select: { organizadorId: true } } } },
        },
      }),
      this.prisma.avaliacaoAgora.findMany({
        where: {
          pedido: { clienteId: { in: unicos } },
          autorPapel: PerfilUsuario.FORNECEDOR,
          revelada: true,
        },
        select: {
          nota: true,
          pedido: { select: { clienteId: true } },
        },
      }),
    ]);

    const notasPorCliente = new Map<string, number[]>();
    for (const id of unicos) notasPorCliente.set(id, []);

    for (const a of avaliacoesContratacao) {
      const id = a.contratacao.evento.organizadorId;
      notasPorCliente.get(id)?.push(Number(a.nota));
    }
    for (const a of avaliacoesAgora) {
      const id = a.pedido.clienteId;
      notasPorCliente.get(id)?.push(a.nota);
    }

    for (const [id, notas] of notasPorCliente.entries()) {
      const totalAvaliacoes = notas.length;
      const novoNoCombina = totalAvaliacoes < MINIMO_AVALIACOES_EXIBIR_NOTA;
      const notaMedia = !novoNoCombina
        ? Number((notas.reduce((s, n) => s + n, 0) / totalAvaliacoes).toFixed(1))
        : null;
      mapa.set(id, { notaMedia, totalAvaliacoes, novoNoCombina });
    }

    return mapa;
  }

  async obterResumosFornecedoresEmLote(
    perfilFornecedorIds: string[],
  ): Promise<Map<string, ResumoNotaSimples>> {
    const unicos = [...new Set(perfilFornecedorIds.filter(Boolean))];
    const mapa = new Map<string, ResumoNotaSimples>();
    if (unicos.length === 0) return mapa;

    const [avaliacoesContratacao, avaliacoesAgora] = await Promise.all([
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: { in: unicos } },
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          contratacao: { select: { perfilFornecedorId: true } },
        },
      }),
      this.prisma.avaliacaoAgora.findMany({
        where: {
          pedido: { perfilFornecedorId: { in: unicos } },
          autorPapel: PerfilUsuario.ORGANIZADOR,
          revelada: true,
        },
        select: {
          nota: true,
          pedido: { select: { perfilFornecedorId: true } },
        },
      }),
    ]);

    const notasPorFornecedor = new Map<string, number[]>();
    for (const id of unicos) notasPorFornecedor.set(id, []);

    for (const a of avaliacoesContratacao) {
      const id = a.contratacao.perfilFornecedorId;
      notasPorFornecedor.get(id)?.push(Number(a.nota));
    }
    for (const a of avaliacoesAgora) {
      const id = a.pedido.perfilFornecedorId;
      notasPorFornecedor.get(id)?.push(a.nota);
    }

    for (const [id, notas] of notasPorFornecedor.entries()) {
      const totalAvaliacoes = notas.length;
      const novoNoCombina = totalAvaliacoes < MINIMO_AVALIACOES_EXIBIR_NOTA;
      const notaMedia = !novoNoCombina
        ? Number((notas.reduce((s, n) => s + n, 0) / totalAvaliacoes).toFixed(1))
        : null;
      mapa.set(id, { notaMedia, totalAvaliacoes, novoNoCombina });
    }

    return mapa;
  }
}
