import {
  calcularDistanciaHaversineKm,
  coordenadasDentroDoBrasil,
  normalizarNomeBusca,
} from '../../src/modules/localidades/utils/localizacao.util';

describe('Localização - Utilitários', () => {
  describe('calcularDistanciaHaversineKm', () => {
    it('deve calcular a distância entre Salvador e Lauro de Freitas em ~21 km (tolerância 1 km)', () => {
      const salvador = { lat: -12.9718, lng: -38.5011 };
      const lauroDeFreitas = { lat: -12.8944, lng: -38.3272 };

      const distancia = calcularDistanciaHaversineKm(
        salvador.lat,
        salvador.lng,
        lauroDeFreitas.lat,
        lauroDeFreitas.lng,
      );

      expect(distancia).toBeGreaterThanOrEqual(20);
      expect(distancia).toBeLessThanOrEqual(22);
      expect(Math.round(distancia)).toBe(21);
    });

    it('deve retornar 0 para o mesmo ponto', () => {
      const distancia = calcularDistanciaHaversineKm(-23.5505, -46.6333, -23.5505, -46.6333);
      expect(distancia).toBe(0);
    });
  });

  describe('normalizarNomeBusca', () => {
    it('deve remover acentos, converter para minúsculas e aparar espaços', () => {
      expect(normalizarNomeBusca('São Paulo')).toBe('sao paulo');
      expect(normalizarNomeBusca('  Florianópolis  ')).toBe('florianopolis');
      expect(normalizarNomeBusca('Santo Ângelo')).toBe('santo angelo');
      expect(normalizarNomeBusca('Brasília')).toBe('brasilia');
      expect(normalizarNomeBusca('Belém')).toBe('belem');
    });
  });

  describe('coordenadasDentroDoBrasil', () => {
    it('deve aceitar coordenadas válidas dentro do Brasil', () => {
      expect(coordenadasDentroDoBrasil(-12.9718, -38.5011)).toBe(true); // Salvador
      expect(coordenadasDentroDoBrasil(-23.5505, -46.6333)).toBe(true); // SP
    });

    it('deve rejeitar coordenadas fora do território brasileiro', () => {
      expect(coordenadasDentroDoBrasil(48.8566, 2.3522)).toBe(false); // Paris
      expect(coordenadasDentroDoBrasil(35.6762, 139.6503)).toBe(false); // Tóquio
      expect(coordenadasDentroDoBrasil(-80.0, 0.0)).toBe(false); // Antártica
    });
  });
});
