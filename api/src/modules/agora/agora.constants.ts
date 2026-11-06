/**
 * Enums e constantes de domínio para o Combina Agora.
 * Mantidos alinhados com a especificação em docs/combina-agora.md.
 */

export enum CategoriaAgora {
  COMIDA = 'COMIDA',
  BEBIDA = 'BEBIDA',
  GELO_CARVAO = 'GELO_CARVAO',
  SOM_LUZ = 'SOM_LUZ',
  DOCES_BOLO = 'DOCES_BOLO',
  RESERVA_BAR = 'RESERVA_BAR',
  UTILIDADES = 'UTILIDADES',
  OUTROS = 'OUTROS',
}

export enum ModoPedidoAgora {
  ENTREGA = 'ENTREGA',
  RETIRADA = 'RETIRADA',
  RESERVA = 'RESERVA',
}

export interface ComboAgora {
  id: string;
  nome: string;
  icone: string;
  descricao: string;
  categoriasSugeridas: CategoriaAgora[];
  itensInclusos: string[];
}

export const COMBOS_AGORA: ComboAgora[] = [
  {
    id: 'resenha-em-casa',
    nome: 'Resenha em casa',
    icone: '🍻',
    descricao: 'Pizzas quentinhas, cerveja gelada, refri e gelo para curtir com a galera em casa.',
    categoriasSugeridas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA, CategoriaAgora.GELO_CARVAO],
    itensInclusos: ['pizza', 'cerveja', 'gelo', 'refrigerante'],
  },
  {
    id: 'happy-hour-da-firma',
    nome: 'Happy hour da firma',
    icone: '💼',
    descricao: 'Cervejas, refrigerantes, gelo e pizzas para descontrair após o expediente.',
    categoriasSugeridas: [CategoriaAgora.BEBIDA, CategoriaAgora.COMIDA, CategoriaAgora.GELO_CARVAO],
    itensInclusos: ['cerveja', 'refrigerante', 'gelo', 'pizza'],
  },
  {
    id: 'aniversario-surpresa-hoje',
    nome: 'Aniversário surpresa hoje',
    icone: '🎂',
    descricao: 'Bolo comemorativo, docinhos clássicos, salgados e refrigerante para não passar em branco.',
    categoriasSugeridas: [CategoriaAgora.DOCES_BOLO, CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
    itensInclusos: ['bolo', 'docinhos', 'pizza', 'refrigerante'],
  },
  {
    id: 'churrasco-de-ultima-hora',
    nome: 'Churrasco de última hora',
    icone: '🥩',
    descricao: 'Carnes no ponto, carvão vegetal, cervejas trincando, gelo e refrigerantes.',
    categoriasSugeridas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA, CategoriaAgora.GELO_CARVAO],
    itensInclusos: ['carne', 'carvao', 'cerveja', 'gelo', 'refrigerante'],
  },
  {
    id: 'noite-de-jogo',
    nome: 'Noite de jogo',
    icone: '⚽',
    descricao: 'Aposte no combo campeão: pizza no capricho, cerveja gelada, refrigerante e gelo.',
    categoriasSugeridas: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA, CategoriaAgora.GELO_CARVAO],
    itensInclusos: ['pizza', 'cerveja', 'refrigerante', 'gelo'],
  },
];
