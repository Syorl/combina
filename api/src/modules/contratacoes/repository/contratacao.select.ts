import { Prisma } from '../../../generated/prisma/client';

/** Projeção pública de uma contratação: só o que as telas precisam (sem ids de dono nem motivos de moderação). */
export const SELECT_CONTRATACAO = {
  id: true,
  propostaId: true,
  eventoId: true,
  perfilFornecedorId: true,
  valor: true,
  status: true,
  canceladoPor: true,
  motivoCancelamento: true,
  canceladaEm: true,
  criadoEm: true,
  atualizadoEm: true,
  evento: {
    select: {
      id: true,
      nome: true,
      data: true,
      cidade: true,
      uf: true,
      endereco: true,
      organizador: { select: { nome: true } },
    },
  },
  perfilFornecedor: {
    select: { id: true, nomeComercial: true, cidade: true, uf: true, telefone: true },
  },
  proposta: {
    select: { id: true, solicitacaoId: true, descricao: true, validaAte: true },
  },
  pagamentos: {
    select: { id: true, tipo: true, valor: true, status: true, modo: true, criadoEm: true },
    orderBy: { criadoEm: 'asc' },
  },
  avaliacoes: {
    select: { id: true, autor: true, nota: true, comentario: true, criadoEm: true },
    orderBy: { criadoEm: 'asc' },
  },
} as const satisfies Prisma.ContratacaoSelect;

export type ContratacaoProjetada = Prisma.ContratacaoGetPayload<{ select: typeof SELECT_CONTRATACAO }>;
