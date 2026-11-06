import { NotFoundException } from '@nestjs/common';
import { CategoriaAgora } from '../../src/modules/agora/agora.constants';
import { CalculadoraAgoraService } from '../../src/modules/agora/service/calculadora-agora.service';

describe('CalculadoraAgoraService (Unitário)', () => {
  let service: CalculadoraAgoraService;

  beforeEach(() => {
    service = new CalculadoraAgoraService();
  });

  describe('Combos fixos', () => {
    it('deve listar os 5 combos previstos na especificação', () => {
      const combos = service.listarCombos();
      expect(combos).toHaveLength(5);
      const nomes = combos.map((c) => c.nome);
      expect(nomes).toContain('Resenha em casa');
      expect(nomes).toContain('Happy hour da firma');
      expect(nomes).toContain('Aniversário surpresa hoje');
      expect(nomes).toContain('Churrasco de última hora');
      expect(nomes).toContain('Noite de jogo');
    });

    it('cada combo possui ícone, descrição, categorias e lista de itens', () => {
      const combos = service.listarCombos();
      for (const combo of combos) {
        expect(combo.icone).toBeDefined();
        expect(combo.descricao).toBeDefined();
        expect(combo.categoriasSugeridas.length).toBeGreaterThan(0);
        expect(combo.itensInclusos.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Cálculo de quantidades sem combo (itens universais)', () => {
    it('calcula quantidades exatas para 6 pessoas e 2 horas', () => {
      const resultado = service.calcular({ pessoas: 6, horas: 2 });

      expect(resultado.pessoas).toBe(6);
      expect(resultado.horas).toBe(2);
      expect(resultado.combo).toBeUndefined();

      // Pizzas: 1 para 3 pessoas -> 6 / 3 = 2
      const pizza = resultado.itens.find((i) => i.id === 'pizza');
      expect(pizza).toBeDefined();
      expect(pizza?.quantidade).toBe(2);
      expect(pizza?.unidade).toBe('unidade');
      expect(pizza?.categoria).toBe(CategoriaAgora.COMIDA);

      // Latas: 3 latas/pessoa em 2h -> 6 * 3 = 18 latas
      const cerveja = resultado.itens.find((i) => i.id === 'cerveja');
      expect(cerveja).toBeDefined();
      expect(cerveja?.quantidade).toBe(18);

      // Gelo: 1 saco de 5kg para cada 20 latas -> 18 latas = 1 saco
      const gelo = resultado.itens.find((i) => i.id === 'gelo');
      expect(gelo).toBeDefined();
      expect(gelo?.quantidade).toBe(1);

      // Carne: 400g por pessoa -> 6 * 0.4 = 2.4 kg
      const carne = resultado.itens.find((i) => i.id === 'carne');
      expect(carne).toBeDefined();
      expect(carne?.quantidade).toBe(2.4);

      // Carvão: 1kg por kg de carne -> Math.ceil(2.4) = 3 kg
      const carvao = resultado.itens.find((i) => i.id === 'carvao');
      expect(carvao).toBeDefined();
      expect(carvao?.quantidade).toBe(3);

      // Refrigerante: 600ml por pessoa -> 6 * 0.6 = 3.6 litros
      const refri = resultado.itens.find((i) => i.id === 'refrigerante');
      expect(refri).toBeDefined();
      expect(refri?.quantidade).toBe(3.6);
    });

    it('calcula acréscimo de 1 lata por hora extra além das 2 primeiras horas', () => {
      // 10 pessoas, 4 horas -> 3 latas (primeiras 2h) + 2 latas extras = 5 latas por pessoa -> 50 latas
      const resultado = service.calcular({ pessoas: 10, horas: 4 });
      const cerveja = resultado.itens.find((i) => i.id === 'cerveja');
      expect(cerveja?.quantidade).toBe(50);

      // Gelo: 50 latas -> Math.ceil(50 / 20) = 3 sacos de 5kg
      const gelo = resultado.itens.find((i) => i.id === 'gelo');
      expect(gelo?.quantidade).toBe(3);
    });

    it('arredonda pizzas para cima para número não divisível por 3', () => {
      // 8 pessoas -> Math.ceil(8 / 3) = 3 pizzas
      const resultado = service.calcular({ pessoas: 8, horas: 2 });
      const pizza = resultado.itens.find((i) => i.id === 'pizza');
      expect(pizza?.quantidade).toBe(3);
    });
  });

  describe('Cálculo com combo específico', () => {
    it('aplica itens específicos para o combo "churrasco-de-ultima-hora"', () => {
      const res = service.calcular({
        pessoas: 15,
        horas: 3,
        combo: 'churrasco-de-ultima-hora',
      });

      expect(res.combo?.id).toBe('churrasco-de-ultima-hora');
      const idsItens = res.itens.map((i) => i.id);
      expect(idsItens).toContain('carne');
      expect(idsItens).toContain('carvao');
      expect(idsItens).toContain('cerveja');
      expect(idsItens).toContain('gelo');
      expect(idsItens).toContain('refrigerante');
      expect(idsItens).not.toContain('pizza');
    });

    it('aplica bolo e docinhos para o combo "aniversario-surpresa-hoje"', () => {
      const res = service.calcular({
        pessoas: 20,
        combo: 'aniversario-surpresa-hoje',
      });

      expect(res.combo?.id).toBe('aniversario-surpresa-hoje');
      const bolo = res.itens.find((i) => i.id === 'bolo');
      expect(bolo).toBeDefined();
      expect(bolo?.quantidade).toBe(2); // 20 * 100g = 2kg
      expect(bolo?.unidade).toBe('kg');

      const docinhos = res.itens.find((i) => i.id === 'docinhos');
      expect(docinhos).toBeDefined();
      expect(docinhos?.quantidade).toBe(80); // 20 * 4 docinhos
    });

    it('lança NotFoundException quando combo informado não existe', () => {
      expect(() => {
        service.calcular({ pessoas: 10, combo: 'combo-inexistente' });
      }).toThrow(NotFoundException);
    });
  });
});
