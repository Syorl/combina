/** Moodboard do evento e Combina Combo (f9-14). Valores monetários como string decimal. */

export interface ItemMoodboard {
  id: string;
  fotoId: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string | null;
  nota: string | null;
  ordem: number;
  fornecedor: { id: string; nomeComercial: string };
}

export interface Moodboard {
  evento: { id: string; nome: string };
  podeEditar: boolean;
  itens: ItemMoodboard[];
}

/** Foto já salva num moodboard do organizador (para o coração da galeria). */
export interface FotoSalva {
  itemId: string;
  eventoId: string;
  fotoId: string;
}

export type StatusCombo = 'AGUARDANDO' | 'ATIVO' | 'PAUSADO' | 'ENCERRADO';
export type StatusParticipanteCombo = 'CONVIDADO' | 'ACEITO' | 'RECUSADO' | 'SAIU';

export interface ParticipanteCombo {
  fornecedor: { id: string; nomeComercial: string; logoUrl: string | null; cidade: string; uf: string };
  item: { tipo: 'SERVICO' | 'PACOTE'; id: string; titulo: string; categoria: string | null; preco: string | null } | null;
  status?: StatusParticipanteCombo;
  criador?: boolean;
}

export interface Combo {
  id: string;
  nome: string;
  descricao: string;
  descontoPercentual: number;
  status: StatusCombo;
  capaUrl: string | null;
  capaMiniaturaUrl: string | null;
  participantes: ParticipanteCombo[];
  totalBase: string | null;
  totalComDesconto: string | null;
}

export interface ComboDoFornecedor extends Combo {
  souCriador: boolean;
  meuStatus: StatusParticipanteCombo;
}
