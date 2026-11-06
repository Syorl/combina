import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriaAgora, COMBOS_AGORA, ComboAgora } from '../agora.constants';
import { CalcularAgoraDto } from '../dto/calcular-agora.dto';

export interface ItemCalculado {
  id: string;
  nome: string;
  quantidade: number;
  unidade: string;
  categoria: CategoriaAgora;
  observacao?: string;
}

export interface ResultadoCalculadora {
  pessoas: number;
  horas: number;
  combo?: ComboAgora;
  itens: ItemCalculado[];
}

@Injectable()
export class CalculadoraAgoraService {
  listarCombos(): ComboAgora[] {
    return COMBOS_AGORA;
  }

  obterComboPorId(id: string): ComboAgora | undefined {
    return COMBOS_AGORA.find((c) => c.id === id);
  }

  calcular(dto: CalcularAgoraDto): ResultadoCalculadora {
    const pessoas = dto.pessoas;
    const horas = dto.horas && dto.horas > 0 ? dto.horas : 2;

    let comboEncontrado: ComboAgora | undefined;
    if (dto.combo) {
      comboEncontrado = this.obterComboPorId(dto.combo);
      if (!comboEncontrado) {
        throw new NotFoundException(`Combo '${dto.combo}' não encontrado.`);
      }
    }

    // Regras de quantidade da especificação:
    // - pizzas (1 grande para 3 pessoas)
    const pizzas = Math.ceil(pessoas / 3);

    // - latas (3 por pessoa nas 2 primeiras horas + 1 por hora extra)
    const latasPorPessoa = horas <= 2 ? 3 : 3 + (horas - 2);
    const latas = pessoas * latasPorPessoa;

    // - gelo (1 saco de 5 kg para cada 20 latas)
    const sacosGelo = latas > 0 ? Math.ceil(latas / 20) : 0;

    // - carne (400 g por pessoa)
    const carneKg = Number(((pessoas * 400) / 1000).toFixed(2));

    // - carvão (1 kg para cada 1 kg de carne)
    const carvaoKg = Math.ceil(carneKg);

    // - refrigerante (600 ml por pessoa)
    const refrigeranteLitros = Number(((pessoas * 600) / 1000).toFixed(1));

    // Itens específicos de aniversário (quando selecionado)
    const boloKg = Math.max(1, Number(((pessoas * 100) / 1000).toFixed(2)));
    const docinhosUn = pessoas * 4;

    const todosItens: Record<string, ItemCalculado> = {
      pizza: {
        id: 'pizza',
        nome: 'Pizza grande (8 fatias)',
        quantidade: pizzas,
        unidade: 'unidade',
        categoria: CategoriaAgora.COMIDA,
        observacao: '1 pizza grande para cada 3 pessoas',
      },
      cerveja: {
        id: 'cerveja',
        nome: 'Cerveja ou chopp (lata 350ml)',
        quantidade: latas,
        unidade: 'lata',
        categoria: CategoriaAgora.BEBIDA,
        observacao: '3 latas/pessoa nas primeiras 2h + 1 por hora extra',
      },
      gelo: {
        id: 'gelo',
        nome: 'Gelo em cubo (saco 5kg)',
        quantidade: sacosGelo,
        unidade: 'saco 5kg',
        categoria: CategoriaAgora.GELO_CARVAO,
        observacao: '1 saco de 5kg para cada 20 latas',
      },
      carne: {
        id: 'carne',
        nome: 'Carne para churrasco (cortes variados)',
        quantidade: carneKg,
        unidade: 'kg',
        categoria: CategoriaAgora.COMIDA,
        observacao: '400g de carne por pessoa',
      },
      carvao: {
        id: 'carvao',
        nome: 'Carvão vegetal',
        quantidade: carvaoKg,
        unidade: 'kg',
        categoria: CategoriaAgora.GELO_CARVAO,
        observacao: '1kg de carvão para cada 1kg de carne',
      },
      refrigerante: {
        id: 'refrigerante',
        nome: 'Refrigerante / suco',
        quantidade: refrigeranteLitros,
        unidade: 'litro',
        categoria: CategoriaAgora.BEBIDA,
        observacao: '600ml por pessoa (~1 garrafa 2L a cada 3 pessoas)',
      },
      bolo: {
        id: 'bolo',
        nome: 'Bolo comemorativo',
        quantidade: boloKg,
        unidade: 'kg',
        categoria: CategoriaAgora.DOCES_BOLO,
        observacao: '100g por pessoa (mínimo 1kg)',
      },
      docinhos: {
        id: 'docinhos',
        nome: 'Docinhos tradicionais (brigadeiro/beijinho)',
        quantidade: docinhosUn,
        unidade: 'unidade',
        categoria: CategoriaAgora.DOCES_BOLO,
        observacao: '4 docinhos por pessoa',
      },
    };

    let itensFiltrados: ItemCalculado[];
    if (comboEncontrado) {
      itensFiltrados = comboEncontrado.itensInclusos
        .map((chave) => todosItens[chave])
        .filter((it): it is ItemCalculado => Boolean(it));
    } else {
      // Sem combo específico: retorna os 6 itens universais da especificação
      itensFiltrados = [
        todosItens.pizza,
        todosItens.cerveja,
        todosItens.gelo,
        todosItens.carne,
        todosItens.carvao,
        todosItens.refrigerante,
      ];
    }

    return {
      pessoas,
      horas,
      combo: comboEncontrado,
      itens: itensFiltrados,
    };
  }
}
