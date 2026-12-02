import { Injectable } from '@nestjs/common';
import {
  Prisma,
  StatusAprovacaoFornecedor,
  StatusCombo,
  StatusParticipanteCombo,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const INCLUSAO_COMBO = {
  capa: { select: { id: true, arquivo: true, miniatura: true, perfilFornecedorId: true } },
  participantes: {
    orderBy: { criadoEm: 'asc' },
    include: {
      perfilFornecedor: {
        select: { id: true, usuarioId: true, nomeComercial: true, logoUrl: true, cidade: true, uf: true, municipioId: true, statusAprovacao: true },
      },
      servico: { select: { id: true, titulo: true, categoria: true, precoBase: true, ativo: true } },
      pacote: { select: { id: true, nome: true, precoAPartirDe: true, ativo: true } },
    },
  },
} as const;

export type ComboCompleto = Prisma.ComboGetPayload<{ include: typeof INCLUSAO_COMBO }>;

@Injectable()
export class CombosRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPerfilPorUsuario(usuarioId: string) {
    return this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true, nomeComercial: true, statusAprovacao: true } });
  }

  buscarPerfisAprovados(ids: string[]) {
    return this.prisma.perfilFornecedor.findMany({
      where: { id: { in: ids }, statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
      select: { id: true, usuarioId: true, nomeComercial: true },
    });
  }

  buscarServicoAtivo(id: string, perfilFornecedorId: string) {
    return this.prisma.servico.findFirst({ where: { id, perfilFornecedorId, ativo: true }, select: { id: true } });
  }

  buscarPacoteAtivo(id: string, perfilFornecedorId: string) {
    return this.prisma.pacote.findFirst({ where: { id, perfilFornecedorId, ativo: true }, select: { id: true } });
  }

  buscarFoto(id: string) {
    return this.prisma.fotoPortfolio.findFirst({ where: { id, descricaoAlt: { not: null } }, select: { id: true, perfilFornecedorId: true } });
  }

  criar(dados: {
    criadorId: string;
    nome: string;
    descricao: string;
    descontoPercentual: number;
    capaFotoId?: string;
    item: { servicoId?: string; pacoteId?: string };
    parceiros: string[];
  }) {
    return this.prisma.combo.create({
      data: {
        criadorId: dados.criadorId,
        nome: dados.nome,
        descricao: dados.descricao,
        descontoPercentual: dados.descontoPercentual,
        capaFotoId: dados.capaFotoId,
        status: StatusCombo.AGUARDANDO,
        participantes: {
          create: [
            { perfilFornecedorId: dados.criadorId, ...dados.item, status: StatusParticipanteCombo.ACEITO, respondidoEm: new Date() },
            ...dados.parceiros.map((id) => ({ perfilFornecedorId: id, status: StatusParticipanteCombo.CONVIDADO })),
          ],
        },
      },
      include: INCLUSAO_COMBO,
    });
  }

  buscarCompleto(id: string) {
    return this.prisma.combo.findUnique({ where: { id }, include: INCLUSAO_COMBO });
  }

  listarDoFornecedor(perfilFornecedorId: string) {
    return this.prisma.combo.findMany({
      where: { participantes: { some: { perfilFornecedorId } } },
      orderBy: { atualizadoEm: 'desc' },
      include: INCLUSAO_COMBO,
    });
  }

  listarAtivos(filtro: { municipioId?: number; fornecedorId?: string; limite: number }) {
    const participanteAceito = {
      status: StatusParticipanteCombo.ACEITO,
      ...(filtro.fornecedorId ? { perfilFornecedorId: filtro.fornecedorId } : {}),
      ...(filtro.municipioId ? { perfilFornecedor: { municipioId: filtro.municipioId } } : {}),
    };
    return this.prisma.combo.findMany({
      where: { status: StatusCombo.ATIVO, participantes: { some: participanteAceito } },
      orderBy: { atualizadoEm: 'desc' },
      take: filtro.limite * 2, // sobra para descartar combos com parceiro que deixou de estar apto
      include: INCLUSAO_COMBO,
    });
  }

  atualizarParticipante(id: string, dados: Prisma.ParticipanteComboUncheckedUpdateInput) {
    return this.prisma.participanteCombo.update({ where: { id }, data: dados });
  }

  convidar(comboId: string, perfilFornecedorId: string) {
    return this.prisma.participanteCombo.upsert({
      where: { comboId_perfilFornecedorId: { comboId, perfilFornecedorId } },
      create: { comboId, perfilFornecedorId, status: StatusParticipanteCombo.CONVIDADO },
      update: { status: StatusParticipanteCombo.CONVIDADO, respondidoEm: null, servicoId: null, pacoteId: null },
    });
  }

  atualizarCombo(id: string, dados: Prisma.ComboUncheckedUpdateInput) {
    return this.prisma.combo.update({ where: { id }, data: dados, include: INCLUSAO_COMBO });
  }

  contarParticipantesAtivos(comboId: string) {
    return this.prisma.participanteCombo.count({
      where: { comboId, status: { in: [StatusParticipanteCombo.CONVIDADO, StatusParticipanteCombo.ACEITO] } },
    });
  }

  buscarEvento(id: string) {
    return this.prisma.evento.findUnique({ where: { id }, select: { id: true, organizadorId: true } });
  }

}
