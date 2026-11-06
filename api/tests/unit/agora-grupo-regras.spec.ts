import {
  calcularDivisaoIgual,
  validarDivisaoManual,
  gerarResumoReembolso,
} from '../../src/modules/agora/grupos/utils/divisao-conta';
import {
  gerarCodigoConvite,
  gerarTokenParticipante,
  hashTokenParticipante,
  verificarPrazoVotacaoExpirado,
  verificarTokenParticipanteExpirado,
} from '../../src/modules/agora/grupos/utils/tokens-convite';
import {
  calcularSeloRespondeRapido,
  calcularSeloSuperFornecedor,
  calcularSeloOrganizadorConfiavel,
  ehCancelamentoEmCimaDaHora,
} from '../../src/modules/agora/avaliacoes/utils/selos-agora';
import {
  validarEtiquetas,
  deveRevelarAvaliacao,
} from '../../src/modules/agora/avaliacoes/utils/etiquetas-avaliacao';
import { formatarNomePrimeiroEInicial } from '../../src/modules/agora/avaliacoes/avaliacoes-itens.service';

describe('Regras puras do Combina Agora (f8-02)', () => {
  describe('Divisão da conta e Resumo de Reembolso', () => {
    it('deve dividir o valor total igualmente tratando resto de centavos', () => {
      const confirmados = [
        { id: '1', apelido: 'Alice' },
        { id: '2', apelido: 'Bob' },
        { id: '3', apelido: 'Carol' },
      ];

      // 100 / 3 = 33.33 + 1 centavo de resto
      const divisao = calcularDivisaoIgual(100.0, confirmados);
      expect(divisao).toHaveLength(3);
      expect(divisao[0].valorSugerido).toBe('33.34');
      expect(divisao[1].valorSugerido).toBe('33.33');
      expect(divisao[2].valorSugerido).toBe('33.33');

      const soma = divisao.reduce((acc, curr) => acc + parseFloat(curr.valorSugerido), 0);
      expect(soma.toFixed(2)).toBe('100.00');
    });

    it('deve retornar lista com valores 0.00 se ninguém confirmou ou valor for zero', () => {
      const confirmados = [{ id: '1', apelido: 'Alice' }];
      const divisao = calcularDivisaoIgual(0, confirmados);
      expect(divisao[0].valorSugerido).toBe('0.00');

      const divisaoVazia = calcularDivisaoIgual(100, []);
      expect(divisaoVazia).toEqual([]);
    });

    it('deve validar divisão manual e identificar diferenças', () => {
      const resultadoValido = validarDivisaoManual(150, [
        { participanteId: '1', valor: 50 },
        { participanteId: '2', valor: 100 },
      ]);
      expect(resultadoValido.valido).toBe(true);
      expect(resultadoValido.diferenca).toBe('0.00');

      const resultadoInvalido = validarDivisaoManual(150, [
        { participanteId: '1', valor: 50 },
        { participanteId: '2', valor: 80 },
      ]);
      expect(resultadoInvalido.valido).toBe(false);
      expect(resultadoInvalido.diferenca).toBe('-20.00');
    });

    it('deve gerar resumo para reembolso de happy hour da empresa respeitando teto por pessoa', () => {
      const resumo = gerarResumoReembolso({
        nomeEmpresa: 'Tech Corp',
        limitePorPessoa: 50.0,
        data: '2026-11-05',
        local: 'Bar do Zé, Centro',
        fornecedor: {
          nomeComercial: 'Bar do Zé',
          cnpj: '12.345.678/0001-90',
        },
        itens: [
          { nome: 'Porção de Petiscos', quantidade: 2, precoUnitario: '80.00', subtotal: '160.00' },
          { nome: 'Chopp Artesanal', quantidade: 10, precoUnitario: '15.00', subtotal: '150.00' },
        ],
        totalPedido: '310.00',
        participantesConfirmados: ['Lucas', 'Mariana', 'Carlos', 'Beatriz'], // 4 confirmados
      });

      // Teto da empresa: 4 * 50 = 200.00
      // Total pedido: 310.00
      // Reembolsável: 200.00
      // Excedente: 110.00
      // Excedente por pessoa: 110 / 4 = 27.50
      expect(resumo.nomeEmpresa).toBe('Tech Corp');
      expect(resumo.totalPedido).toBe('310.00');
      expect(resumo.totalConfirmados).toBe(4);
      expect(resumo.valorReembolsavel).toBe('200.00');
      expect(resumo.valorExcedente).toBe('110.00');
      expect(resumo.excedentePorPessoa).toBe('27.50');
    });

    it('deve reembolsar valor integral se o total ficar abaixo do teto da empresa', () => {
      const resumo = gerarResumoReembolso({
        nomeEmpresa: 'Tech Corp',
        limitePorPessoa: 100.0,
        data: '2026-11-05',
        local: 'Pizzaria',
        fornecedor: { nomeComercial: 'Pizzaria Top' },
        itens: [{ nome: 'Pizza Família', quantidade: 2, precoUnitario: '70.00', subtotal: '140.00' }],
        totalPedido: 140.0,
        participantesConfirmados: ['Lucas', 'Mariana'], // 2 pessoas -> teto 200
      });

      expect(resumo.valorReembolsavel).toBe('140.00');
      expect(resumo.valorExcedente).toBe('0.00');
      expect(resumo.excedentePorPessoa).toBe('0.00');
    });
  });

  describe('Tokens e Códigos de Convite', () => {
    it('deve gerar código de convite seguro com no mínimo 128 bits e URL-safe', () => {
      const codigo = gerarCodigoConvite();
      expect(typeof codigo).toBe('string');
      expect(codigo.length).toBeGreaterThanOrEqual(32); // 16 bytes em hex = 32 caracteres (128 bits)
      expect(/^[0-9a-fA-F]+$/.test(codigo)).toBe(true);
    });

    it('deve gerar token de participante e calcular hash SHA-256 consistente', () => {
      const token = gerarTokenParticipante();
      const hash1 = hashTokenParticipante(token);
      const hash2 = hashTokenParticipante(token);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64);
      expect(hash1).not.toBe(token);
    });

    it('deve verificar expiração do prazo de votação', () => {
      const agora = new Date('2026-11-05T12:00:00Z');
      const expirado = new Date('2026-11-05T11:59:00Z');
      const ativo = new Date('2026-11-05T12:15:00Z');

      expect(verificarPrazoVotacaoExpirado(expirado, agora)).toBe(true);
      expect(verificarPrazoVotacaoExpirado(ativo, agora)).toBe(false);
    });

    it('deve verificar expiração de token de participante (48h após encerramento do prazo)', () => {
      const prazoFim = new Date('2026-11-05T12:00:00Z');
      const momentoDentro48h = new Date('2026-11-06T12:00:00Z');
      const momentoApos48h = new Date('2026-11-07T12:01:00Z');

      expect(verificarTokenParticipanteExpirado(prazoFim, momentoDentro48h)).toBe(false);
      expect(verificarTokenParticipanteExpirado(prazoFim, momentoApos48h)).toBe(true);
    });
  });

  describe('Selos e Penalidades do Agora', () => {
    it('Selo RESPONDE_RAPIDO: exige mediana < 5 min com no mínimo 5 respostas', () => {
      // Menos de 5 respostas -> false
      expect(calcularSeloRespondeRapido([60, 120, 180, 200])).toBe(false);

      // 5 respostas com mediana < 300s (5 min) -> true
      // Tempos: [60, 90, 120, 180, 240] -> mediana = 120s < 300s
      expect(calcularSeloRespondeRapido([60, 90, 120, 180, 240])).toBe(true);

      // Mediana >= 300s -> false
      // Tempos: [300, 310, 350, 400, 500] -> mediana = 350s
      expect(calcularSeloRespondeRapido([300, 310, 350, 400, 500])).toBe(false);
    });

    it('Selo SUPER_FORNECEDOR: nota >= 4.8 com >= 10 avaliações e < 5% cancelamentos em 90 dias', () => {
      // Aprovado
      expect(
        calcularSeloSuperFornecedor({
          notaMedia: 4.9,
          totalAvaliacoes: 15,
          totalCancelamentosPeloFornecedor90d: 0,
          totalPedidosOuContratacoes90d: 20,
        }),
      ).toBe(true);

      // Rejeitado por nota < 4.8
      expect(
        calcularSeloSuperFornecedor({
          notaMedia: 4.7,
          totalAvaliacoes: 20,
          totalCancelamentosPeloFornecedor90d: 0,
          totalPedidosOuContratacoes90d: 20,
        }),
      ).toBe(false);

      // Rejeitado por menos de 10 avaliações
      expect(
        calcularSeloSuperFornecedor({
          notaMedia: 5.0,
          totalAvaliacoes: 8,
          totalCancelamentosPeloFornecedor90d: 0,
          totalPedidosOuContratacoes90d: 10,
        }),
      ).toBe(false);

      // Rejeitado por taxa de cancelamento >= 5% (1 cancelamento em 10 atendimentos = 10%)
      expect(
        calcularSeloSuperFornecedor({
          notaMedia: 4.9,
          totalAvaliacoes: 20,
          totalCancelamentosPeloFornecedor90d: 1,
          totalPedidosOuContratacoes90d: 10,
        }),
      ).toBe(false);
    });

    it('Selo ORGANIZADOR_CONFIAVEL: nota >= 4.7 com >= 5 avaliações e 0 cancelamentos em cima da hora', () => {
      // Aprovado
      expect(
        calcularSeloOrganizadorConfiavel({
          notaMedia: 4.8,
          totalAvaliacoes: 6,
          cancelamentosEmCimaDaHora90d: 0,
        }),
      ).toBe(true);

      // Rejeitado por cancelamento em cima da hora
      expect(
        calcularSeloOrganizadorConfiavel({
          notaMedia: 5.0,
          totalAvaliacoes: 10,
          cancelamentosEmCimaDaHora90d: 1,
        }),
      ).toBe(false);

      // Rejeitado por menos de 5 avaliações
      expect(
        calcularSeloOrganizadorConfiavel({
          notaMedia: 4.9,
          totalAvaliacoes: 4,
          cancelamentosEmCimaDaHora90d: 0,
        }),
      ).toBe(false);
    });

    it('Penalidade por sumir: cancelamento após ACEITO conta como em cima da hora', () => {
      expect(ehCancelamentoEmCimaDaHora('AGUARDANDO')).toBe(false);
      expect(ehCancelamentoEmCimaDaHora('ACEITO')).toBe(true);
      expect(ehCancelamentoEmCimaDaHora('PREPARANDO')).toBe(true);
      expect(ehCancelamentoEmCimaDaHora('A_CAMINHO')).toBe(true);
      expect(ehCancelamentoEmCimaDaHora('PRONTO')).toBe(true);
    });
  });

  describe('Avaliação de 10 segundos & Duplo-cego', () => {
    it('deve validar etiquetas específicas para ORGANIZADOR (cliente)', () => {
      const valido = validarEtiquetas('ORGANIZADOR', ['PONTUAL', 'QUENTINHA', 'BEM_EMBALADO']);
      expect(valido.valido).toBe(true);

      const invalidoPerfil = validarEtiquetas('ORGANIZADOR', ['EDUCADO']); // EDUCADO é do fornecedor
      expect(invalidoPerfil.valido).toBe(false);

      const maisDeTres = validarEtiquetas('ORGANIZADOR', [
        'PONTUAL',
        'GELADA',
        'QUENTINHA',
        'CAPRICHADO',
      ]);
      expect(maisDeTres.valido).toBe(false);
    });

    it('deve validar etiquetas específicas para FORNECEDOR', () => {
      const valido = validarEtiquetas('FORNECEDOR', ['EDUCADO', 'PAGOU_CERTINHO']);
      expect(valido.valido).toBe(true);

      const invalido = validarEtiquetas('FORNECEDOR', ['GELADA']);
      expect(invalido.valido).toBe(false);
    });

    it('deve revelar avaliação se ambas avaliaram ou após 72 horas', () => {
      const momentoCriacao = new Date('2026-11-05T10:00:00Z');
      const momento24hDepois = new Date('2026-11-06T10:00:00Z');
      const momento73hDepois = new Date('2026-11-08T11:00:00Z');

      // Ambas avaliaram -> revela imediatamente
      expect(deveRevelarAvaliacao(true, momentoCriacao, momento24hDepois)).toBe(true);

      // Apenas uma avaliou e menos de 72h -> não revela
      expect(deveRevelarAvaliacao(false, momentoCriacao, momento24hDepois)).toBe(false);

      // Apenas uma avaliou mas passou de 72h -> revela
      expect(deveRevelarAvaliacao(false, momentoCriacao, momento73hDepois)).toBe(true);
    });

    it('deve formatar o nome do autor exibindo apenas o primeiro nome e a inicial do sobrenome', () => {
      expect(formatarNomePrimeiroEInicial('Mariana Silva')).toBe('Mariana S.');
      expect(formatarNomePrimeiroEInicial('Carlos Eduardo de Souza')).toBe('Carlos S.');
      expect(formatarNomePrimeiroEInicial('Alice')).toBe('Alice');
    });
  });
});
