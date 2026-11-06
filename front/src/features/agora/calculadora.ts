import type { ItemCalculadoQuantidades } from '@/types/agora-grupo';

/**
 * Calculadora de quantidades do Combina Agora:
 * por pessoas e horas ->
 * - pizzas (1 grande para 3 pessoas)
 * - latas (3 por pessoa nas 2 primeiras horas + 1 por hora extra)
 * - gelo (1 saco de 5 kg para cada 20 latas)
 * - carne (400 g por pessoa)
 * - carvão (1 kg para cada 1 kg de carne)
 * - refrigerante (600 ml por pessoa)
 */
export function calcularQuantidades(pessoas: number, horas: number = 3): ItemCalculadoQuantidades[] {
  const p = Math.max(0, Math.round(pessoas));
  const h = Math.max(1, Math.round(horas));

  if (p === 0) {
    return [
      { item: 'Pizzas', quantidade: 0, unidade: 'grandes', detalhe: '1 grande para cada 3 pessoas' },
      { item: 'Cerveja/Bebidas', quantidade: 0, unidade: 'latas', detalhe: '3 por pessoa (2h) + 1/h extra' },
      { item: 'Gelo', quantidade: 0, unidade: 'sacos (5 kg)', detalhe: '1 saco para cada 20 latas' },
      { item: 'Carne', quantidade: 0, unidade: 'kg', detalhe: '400 g por pessoa' },
      { item: 'Carvão', quantidade: 0, unidade: 'kg', detalhe: '1 kg para cada 1 kg de carne' },
      { item: 'Refrigerante/Água', quantidade: 0, unidade: 'litros', detalhe: '600 ml por pessoa' },
    ];
  }

  const pizzas = Math.ceil(p / 3);
  const latasPorPessoa = Math.min(h, 2) * 3 + Math.max(0, h - 2) * 1;
  const latas = p * latasPorPessoa;
  const sacosGelo = Math.ceil(latas / 20);
  const carneKg = Math.round((p * 0.4) * 10) / 10;
  const carvaoKg = Math.ceil(carneKg);
  const refrigeranteLitros = Math.round((p * 0.6) * 10) / 10;

  return [
    {
      item: 'Pizzas',
      quantidade: pizzas,
      unidade: 'grandes',
      detalhe: `1 grande para cada 3 pessoas (${p} confirmados)`,
    },
    {
      item: 'Cerveja/Bebidas',
      quantidade: latas,
      unidade: 'latas',
      detalhe: `${latasPorPessoa} latas por pessoa para ${h}h de resenha`,
    },
    {
      item: 'Gelo',
      quantidade: sacosGelo,
      unidade: 'sacos (5 kg)',
      detalhe: `1 saco de 5 kg para cada 20 latas (${sacosGelo * 5} kg)`,
    },
    {
      item: 'Carne para churrasco',
      quantidade: carneKg,
      unidade: 'kg',
      detalhe: '400 g por pessoa',
    },
    {
      item: 'Carvão',
      quantidade: carvaoKg,
      unidade: 'kg',
      detalhe: '1 kg de carvão para cada 1 kg de carne',
    },
    {
      item: 'Refrigerante/Água',
      quantidade: refrigeranteLitros,
      unidade: 'litros',
      detalhe: '600 ml por pessoa',
    },
  ];
}
