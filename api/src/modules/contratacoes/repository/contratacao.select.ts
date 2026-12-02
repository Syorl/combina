import { Prisma } from '../../../generated/prisma/client';

/** Projeção pública de uma contratação: só o que as telas precisam (sem ids de dono nem motivos de moderação). */
export const SELECT_CONTRATACAO = {
  id: true,
  propostaId: true,
  eventoId: true,
  perfilFornecedorId: true,
  valor: true,
  percentualSinal: true,
  valorSinal: true,
  saldoRestante: true,
  status: true,
  preReservaExpiraEm: true,
  sinalPagoEm: true,
  saldoPagoEm: true,
  saldoVenceEm: true,
  reciboSinal: true,
  reciboSaldo: true,
  creditoUsado: true,
  repassadoEm: true,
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
    select: { id: true, nomeComercial: true, logoUrl: true, cidade: true, uf: true, telefone: true },
  },
  proposta: {
    select: { id: true, solicitacaoId: true, descricao: true, validaAte: true },
  },
  pagamentos: {
    select: {
      id: true,
      tipo: true,
      valor: true,
      status: true,
      modo: true,
      forma: true,
      recibo: true,
      repassadoEm: true,
      criadoEm: true,
    },
    orderBy: { criadoEm: 'asc' },
  },
  avaliacoes: {
    where: { ocultadaEm: null },
    select: {
      id: true,
      autor: true,
      nota: true,
      etiquetas: true,
      comentario: true,
      revelada: true,
      ocultaAte: true,
      resposta: true,
      respondidaEm: true,
      criadoEm: true,
    },
    orderBy: { criadoEm: 'asc' },
  },
} as const satisfies Prisma.ContratacaoSelect;

export type ContratacaoProjetada = Prisma.ContratacaoGetPayload<{ select: typeof SELECT_CONTRATACAO }>;
