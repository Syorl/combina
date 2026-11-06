import {
  formatarDataBr,
  sanitizarTextoPuro,
  substituirVariaveisResposta,
} from '../../src/modules/fornecedores/respostas-rapidas/utils/variaveis-resposta';

describe('VariaveisResposta', () => {
  describe('sanitizarTextoPuro', () => {
    it('deve remover tags HTML mantendo apenas o texto puro', () => {
      const entrada = '<script>alert("xss")</script><b>Olá mundo</b>';
      expect(sanitizarTextoPuro(entrada)).toBe('alert("xss")Olá mundo');
    });

    it('deve retornar string vazia para entrada vazia ou nula', () => {
      expect(sanitizarTextoPuro('')).toBe('');
    });
  });

  describe('formatarDataBr', () => {
    it('deve formatar data no padrão dd/mm/aaaa', () => {
      const data = new Date('2027-10-15T12:00:00Z');
      const formatada = formatarDataBr(data);
      expect(formatada).toContain('15/10/2027');
    });

    it('deve retornar fallback se data for inválida', () => {
      expect(formatarDataBr('invalida')).toBe('a data combinada');
      expect(formatarDataBr(null)).toBe('a data combinada');
    });
  });

  describe('substituirVariaveisResposta', () => {
    it('deve substituir todas as variáveis no texto no servidor', () => {
      const template =
        'Olá, {nome}! Vi que seu evento "{evento}" será em {data} para {convidados} pessoas.';
      const contexto = {
        nome: 'Carlos Eduardo Silva',
        evento: 'Casamento dos Sonhos',
        data: new Date('2027-12-05T15:00:00Z'),
        convidados: 150,
      };

      const resultado = substituirVariaveisResposta(template, contexto);

      expect(resultado).toContain('Olá, Carlos!');
      expect(resultado).toContain('Casamento dos Sonhos');
      expect(resultado).toContain('05/12/2027');
      expect(resultado).toContain('150');
      expect(resultado).not.toContain('{nome}');
      expect(resultado).not.toContain('{evento}');
      expect(resultado).not.toContain('{data}');
      expect(resultado).not.toContain('{convidados}');
    });

    it('deve usar fallbacks elegantes quando campos do contexto estiverem ausentes', () => {
      const template =
        'Olá, {nome}! Obrigado pelo contato sobre {evento} em {data} com {convidados} convidados.';
      const resultado = substituirVariaveisResposta(template, null);

      expect(resultado).toContain('Olá, cliente!');
      expect(resultado).toContain('seu evento');
      expect(resultado).toContain('a data combinada');
      expect(resultado).toContain('o número de');
    });

    it('deve remover tags HTML do resultado final', () => {
      const template = '<h1>Olá, {nome}!</h1><p>Tudo bem?</p>';
      const resultado = substituirVariaveisResposta(template, { nome: 'Mariana' });

      expect(resultado).toBe('Olá, Mariana!Tudo bem?');
      expect(resultado).not.toContain('<');
      expect(resultado).not.toContain('>');
    });
  });
});
