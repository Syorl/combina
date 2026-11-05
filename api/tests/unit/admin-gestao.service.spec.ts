import { BadRequestException } from '@nestjs/common';
import { ConfiguracoesPlataformaService } from '../../src/modules/admin/service/configuracoes-plataforma.service';
import { AdminQualidadeService } from '../../src/modules/admin/service/admin-qualidade.service';
import { AdminComunicadosService } from '../../src/modules/admin/service/admin-comunicados.service';
import { AdminLgpdService } from '../../src/modules/admin/service/admin-lgpd.service';
import { ErrosSistemaService } from '../../src/modules/admin/service/erros-sistema.service';
import { AdminSaudeService } from '../../src/modules/admin/service/admin-saude.service';
import { PublicoComunicado, TipoNotificacao, TipoPedidoLgpd, StatusPedidoLgpd } from '../../src/generated/prisma/client';

describe('AdminGestao - Testes Unitários dos Serviços', () => {
  describe('ConfiguracoesPlataformaService', () => {
    let service: ConfiguracoesPlataformaService;
    let prismaMock: any;
    let auditoriaMock: any;

    let registrosBanco: Map<string, any>;

    beforeEach(() => {
      registrosBanco = new Map();
      prismaMock = {
        configuracaoPlataforma: {
          findMany: jest.fn().mockImplementation(() =>
            Promise.resolve(Array.from(registrosBanco.entries()).map(([chave, valor]) => ({ chave, valor }))),
          ),
          upsert: jest.fn().mockImplementation(({ where, update, create }) => {
            const valor = update ? update.valor : create.valor;
            registrosBanco.set(where.chave, valor);
            return Promise.resolve({ chave: where.chave, valor });
          }),
        },
        $transaction: jest.fn().mockImplementation((operacoes) => Promise.all(operacoes)),
      };
      auditoriaMock = {
        registrar: jest.fn().mockResolvedValue(undefined),
      };
      service = new ConfiguracoesPlataformaService(prismaMock, auditoriaMock);
    });

    it('deve retornar configurações padrão quando banco estiver vazio', async () => {
      const config = await service.obterConfiguracoes();
      expect(config.percentualSinalPadrao).toBe(40);
      expect(config.prazoPreReservaHoras).toBe(48);
      expect(config.valorCreditoIndicacao).toBe(50);
    });

    it('deve validar limites das configurações ao atualizar', async () => {
      await expect(
        service.atualizarConfiguracoes({ percentualSinalPadrao: 20 }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.atualizarConfiguracoes({ percentualSinalPadrao: 60 }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.atualizarConfiguracoes({ valorCreditoIndicacao: -10 }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve atualizar configuração válida e registrar auditoria', async () => {
      const atualizado = await service.atualizarConfiguracoes(
        { percentualSinalPadrao: 45, valorCreditoIndicacao: 75 },
        'admin-1',
        '127.0.0.1',
      );

      expect(atualizado.percentualSinalPadrao).toBe(45);
      expect(atualizado.valorCreditoIndicacao).toBe(75);
      expect(prismaMock.configuracaoPlataforma.upsert).toHaveBeenCalledTimes(2);
      expect(auditoriaMock.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: 'ADMIN_CONFIGURACAO_ALTERADA',
          atorId: 'admin-1',
        }),
      );
    });

    it('deve utilizar cache de leitura em chamadas subsequentes', async () => {
      await service.obterConfiguracoes();
      await service.obterConfiguracoes();
      expect(prismaMock.configuracaoPlataforma.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('AdminQualidadeService', () => {
    let service: AdminQualidadeService;
    let prismaMock: any;

    beforeEach(() => {
      prismaMock = {
        perfilFornecedor: {
          findMany: jest.fn(),
        },
        avaliacao: {
          findMany: jest.fn(),
          aggregate: jest.fn().mockResolvedValue({
            _avg: { nota: 3.1 },
            _count: { id: 2 },
          }),
        },
        solicitacao: {
          findMany: jest.fn(),
        },
        contratacao: {
          count: jest.fn(),
        },
        ocorrencia: {
          count: jest.fn(),
        },
      };
      service = new AdminQualidadeService(prismaMock);
    });

    it('deve calcular métricas e gerar alertas para fornecedor com nota baixa e cancelamentos', async () => {
      prismaMock.perfilFornecedor.findMany.mockResolvedValue([
        {
          id: 'forn-1',
          usuarioId: 'u1',
          nomeComercial: 'Buffet Sonho',
          statusAprovacao: 'APROVADO',
          cidade: 'Campinas',
          uf: 'SP',
          usuario: {
            id: 'u1',
            criadoEm: new Date(Date.now() - 365 * 86400000),
            atualizadoEm: new Date(Date.now() - 40 * 86400000),
            sessoes: [],
          },
          servicos: [{ id: 's1', atualizadoEm: new Date(Date.now() - 40 * 86400000) }],
        },
      ]);

      prismaMock.avaliacao.findMany.mockResolvedValue([
        { nota: 3.0 },
        { nota: 3.2 },
      ]);

      prismaMock.solicitacao.findMany.mockResolvedValue([
        {
          criadoEm: new Date(Date.now() - 3600000),
          propostas: [{ criadoEm: new Date(Date.now() - 1800000) }],
          mensagens: [],
        },
      ]);

      // contratacoesAtivas, cancelamentosTotal, cancelamentosFornecedor
      prismaMock.contratacao.count
        .mockResolvedValueOnce(1) // ativas
        .mockResolvedValueOnce(3) // cancelamentos total
        .mockResolvedValueOnce(3); // cancelamentos fornecedor

      prismaMock.ocorrencia.count.mockResolvedValue(2);

      const resultado = await service.obterQualidade({});
      expect(resultado.meta.total).toBe(1);
      const item = resultado.dados[0];
      expect(item.notaMedia).toBe(3.1);
      expect(item.cancelamentos).toBe(3);
      expect(item.ocorrencias).toBe(2);
      expect(item.alertas).toContain('NOTA_BAIXA');
      expect(item.alertas).toContain('CANCELAMENTOS_ALTOS');
      expect(item.alertas).toContain('INATIVO');
    });
  });

  describe('AdminComunicadosService', () => {
    let service: AdminComunicadosService;
    let prismaMock: any;
    let notificacoesMock: any;
    let auditoriaMock: any;

    beforeEach(() => {
      prismaMock = {
        comunicado: {
          create: jest.fn(),
          findUnique: jest.fn(),
          update: jest.fn(),
          findMany: jest.fn(),
          count: jest.fn(),
        },
        usuario: {
          findMany: jest.fn(),
        },
      };
      notificacoesMock = {
        notificar: jest.fn().mockResolvedValue(undefined),
      };
      auditoriaMock = {
        registrar: jest.fn().mockResolvedValue(undefined),
      };
      service = new AdminComunicadosService(prismaMock, auditoriaMock, notificacoesMock);
    });

    it('deve disparar notificações imediatas para o público FORNECEDORES', async () => {
      prismaMock.comunicado.create.mockResolvedValue({
        id: 'com-1',
        publico: PublicoComunicado.FORNECEDORES,
        titulo: 'Aviso importante',
        texto: 'Novas diretrizes',
        link: '/ajuda',
        agendadoPara: null,
        enviadoEm: new Date(),
      });
      prismaMock.usuario.findMany.mockResolvedValue([
        { id: 'user-forn-1' },
        { id: 'user-forn-2' },
      ]);

      const res = await service.criar(
        {
          publico: PublicoComunicado.FORNECEDORES,
          titulo: 'Aviso importante',
          texto: 'Novas diretrizes',
          link: '/ajuda',
        },
        'admin-1',
      );

      expect(res.id).toBe('com-1');
      expect(prismaMock.usuario.findMany).toHaveBeenCalledWith({
        where: { bloqueadoEm: null, perfil: 'FORNECEDOR' },
        select: { id: true },
      });
      expect(notificacoesMock.notificar).toHaveBeenCalledTimes(2);
      expect(notificacoesMock.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: TipoNotificacao.COMUNICADO,
          titulo: 'Aviso importante',
        }),
      );
    });

    it('não deve disparar imediatamente se for agendado', async () => {
      const dataFutura = new Date(Date.now() + 86400000).toISOString();
      prismaMock.comunicado.create.mockResolvedValue({
        id: 'com-2',
        publico: PublicoComunicado.TODOS,
        titulo: 'Aviso futuro',
        texto: 'Texto futuro',
        agendadoPara: new Date(dataFutura),
        enviadoEm: null,
      });

      await service.criar(
        {
          publico: PublicoComunicado.TODOS,
          titulo: 'Aviso futuro',
          texto: 'Texto futuro',
          agendadoPara: dataFutura,
        },
        'admin-1',
      );

      expect(notificacoesMock.notificar).not.toHaveBeenCalled();
    });

    it('deve cancelar comunicado agendado ainda não enviado', async () => {
      prismaMock.comunicado.findUnique.mockResolvedValue({
        id: 'com-2',
        enviadoEm: null,
        canceladoEm: null,
      });
      prismaMock.comunicado.update.mockResolvedValue({
        id: 'com-2',
        canceladoEm: new Date(),
      });

      const res = await service.cancelar('com-2', 'admin-1');
      expect(res.canceladoEm).toBeDefined();
      expect(auditoriaMock.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: 'ADMIN_COMUNICADO_CANCELADO',
          atorId: 'admin-1',
        }),
      );
    });
  });

  describe('AdminLgpdService', () => {
    let service: AdminLgpdService;
    let prismaMock: any;

    beforeEach(() => {
      prismaMock = {
        pedidoLgpd: {
          create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'lgpd-1', ...data })),
          findMany: jest.fn(),
          count: jest.fn(),
        },
      };
      service = new AdminLgpdService(prismaMock);
    });

    it('deve registrar pedido de exportação com prazo de 15 dias', async () => {
      const antes = Date.now();
      const pedido = await service.registrarPedido('u1', TipoPedidoLgpd.EXPORTACAO, StatusPedidoLgpd.PENDENTE, { motivo: 'cópia pessoal' });
      const depois = Date.now();

      expect(pedido.tipo).toBe('EXPORTACAO');
      expect(pedido.status).toBe('PENDENTE');
      const prazo = new Date(pedido.prazoAtendimento).getTime();
      const quinzeDiasEmMs = 15 * 24 * 60 * 60 * 1000;
      expect(prazo).toBeGreaterThanOrEqual(antes + quinzeDiasEmMs - 1000);
      expect(prazo).toBeLessThanOrEqual(depois + quinzeDiasEmMs + 1000);
    });
  });

  describe('AdminSaudeService & ErrosSistemaService', () => {
    let errosService: ErrosSistemaService;
    let saudeService: AdminSaudeService;
    let prismaMock: any;

    beforeEach(() => {
      errosService = new ErrosSistemaService();
      prismaMock = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([{ ok: 1 }]),
        execucaoRotina: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      saudeService = new AdminSaudeService(prismaMock, errosService);
    });

    it('deve registrar e sanitizar erros capturados', () => {
      errosService.registrarErro(
        'POST',
        '/auth/login?token=xyz123&senha=segredo123',
        500,
        'Erro de conexão para o usuário ana@exemplo.com com senha secreta',
      );

      const erros = errosService.obterUltimosErros();
      expect(erros).toHaveLength(1);
      expect(erros[0].rota).toContain('***');
      expect(erros[0].rota).not.toContain('xyz123');
      expect(erros[0].rota).not.toContain('segredo123');
      expect(erros[0].mensagem).toContain('***@***.***');
      expect(erros[0].mensagem).not.toContain('ana@exemplo.com');
    });

    it('deve retornar status dos componentes do sistema na rota de saúde', async () => {
      const saude = await saudeService.obterSaude();
      expect(saude.statusGeral).toBeDefined();
      expect(saude.banco.status).toBe('OPERACIONAL');
      expect(saude.email.status).toBe('OPERACIONAL');
      expect(saude.push.status).toBeDefined();
      expect(saude.geocodificacao.status).toBe('OPERACIONAL');
      expect(saude.ultimosErros).toBeInstanceOf(Array);
    });
  });
});
