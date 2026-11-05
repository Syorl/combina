import { validarCnpj, formatarCnpj } from '../../src/shared/utils/cnpj.util';
import { anonimizarIp, truncarUserAgent } from '../../src/modules/contratacoes/utils/anonimizar-ip.util';
import { ContratosService } from '../../src/modules/contratacoes/service/contratos.service';

describe('CNPJ, Anonimização de IP e Contratos (Unitário)', () => {
  describe('validarCnpj', () => {
    it('valida CNPJ correto com ou sem formatação', () => {
      // Banco do Brasil: 00.000.000/0001-91
      expect(validarCnpj('00.000.000/0001-91')).toBe(true);
      expect(validarCnpj('00000000000191')).toBe(true);
      // Petrobras: 33.000.167/0001-01
      expect(validarCnpj('33.000.167/0001-01')).toBe(true);
    });

    it('rejeita CNPJ com dígitos verificadores errados', () => {
      expect(validarCnpj('00.000.000/0001-92')).toBe(false);
      expect(validarCnpj('33.000.167/0001-99')).toBe(false);
    });

    it('rejeita CNPJ com tamanho inválido ou dígitos repetidos', () => {
      expect(validarCnpj('11.111.111/1111-11')).toBe(false);
      expect(validarCnpj('00.000.000/0000-00')).toBe(false);
      expect(validarCnpj('123456')).toBe(false);
      expect(validarCnpj('')).toBe(false);
    });

    it('formata CNPJ corretamente', () => {
      expect(formatarCnpj('00000000000191')).toBe('00.000.000/0001-91');
      expect(formatarCnpj('00.000.000/0001-91')).toBe('00.000.000/0001-91');
    });
  });

  describe('anonimizarIp e truncarUserAgent', () => {
    it('anonimiza IPv4 mascarando o último octeto', () => {
      expect(anonimizarIp('192.168.1.55')).toBe('192.168.1.xxx');
      expect(anonimizarIp('10.0.0.1')).toBe('10.0.0.xxx');
    });

    it('extrai primeiro IP de lista com múltiplos IPs (x-forwarded-for)', () => {
      expect(anonimizarIp('203.0.113.195, 70.41.3.18, 150.172.238.178')).toBe('203.0.113.xxx');
    });

    it('trata IPv6 anonimizando a segunda metade', () => {
      const ipv6Anon = anonimizarIp('2001:0db8:85a3:0000:0000:8a2e:0370:7334');
      expect(ipv6Anon).toBe('2001:0db8:85a3::xxxx');
    });

    it('trata valores indefinidos ou vazios', () => {
      expect(anonimizarIp(null)).toBe('0.0.0.xxx');
      expect(anonimizarIp(undefined)).toBe('0.0.0.xxx');
    });

    it('trunca user-agent para no máximo 150 caracteres', () => {
      const uaLongo = 'A'.repeat(500);
      expect(truncarUserAgent(uaLongo).length).toBe(150);
      expect(truncarUserAgent('Mozilla/5.0')).toBe('Mozilla/5.0');
      expect(truncarUserAgent(null)).toBe('Desconhecido');
    });
  });

  describe('ContratosService.gerarTermosCanonicos', () => {
    const service = new ContratosService({} as never, {} as never, {} as never);

    it('gera hash SHA-256 determinístico e estável para os mesmos dados', () => {
      const dados = {
        numero: 'CT-202611-ABC12345',
        organizadorNome: 'Maria Organizadora',
        organizadorEmail: 'maria@exemplo.com',
        fornecedorNome: 'Buffet Delícia',
        fornecedorEmail: 'contato@buffet.com',
        fornecedorCnpj: '00.000.000/0001-91',
        eventoNome: 'Casamento Maria e João',
        eventoData: new Date('2026-12-15T18:00:00.000Z'),
        eventoLocal: 'São Paulo/SP',
        servicoDescricao: 'Buffet completo para 150 convidados',
        valorTotal: 5000,
        valorSinal: 1000,
        percentualSinal: 20,
        saldoRestante: 4000,
      };

      const res1 = service.gerarTermosCanonicos(dados);
      const res2 = service.gerarTermosCanonicos(dados);

      expect(res1.hashSha256).toBe(res2.hashSha256);
      expect(res1.hashSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(res1.termos).toContain('CONTRATANTE: Maria Organizadora');
      expect(res1.termos).toContain('CONTRATADA: Buffet Delícia');
      expect(res1.termos).toContain('00.000.000/0001-91');
      expect(res1.termos).toContain('R$ 5000.00');
      expect(res1.termos).toContain('POLÍTICA DE CANCELAMENTO');
    });

    it('alteração de qualquer campo gera hash diferente', () => {
      const base = {
        numero: 'CT-202611-ABC12345',
        organizadorNome: 'Maria Organizadora',
        organizadorEmail: 'maria@exemplo.com',
        fornecedorNome: 'Buffet Delícia',
        fornecedorEmail: 'contato@buffet.com',
        fornecedorCnpj: '00.000.000/0001-91',
        eventoNome: 'Casamento Maria e João',
        eventoData: new Date('2026-12-15T18:00:00.000Z'),
        eventoLocal: 'São Paulo/SP',
        servicoDescricao: 'Buffet completo',
        valorTotal: 5000,
        valorSinal: 1000,
        percentualSinal: 20,
        saldoRestante: 4000,
      };

      const res1 = service.gerarTermosCanonicos(base);
      const res2 = service.gerarTermosCanonicos({ ...base, valorTotal: 5500 });
      expect(res1.hashSha256).not.toBe(res2.hashSha256);
    });
  });
});
