import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import {
  FormaPagamento,
  ModoPagamento,
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusMudancaData,
  StatusOcorrencia,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  StatusVerificacao,
  TipoNotificacao,
  TipoOcorrencia,
  TipoPagamento,
} from '../../src/generated/prisma/client';

describe('Admin Operação: Atenção, Financeiro, Contratações e Relatórios (Integração HTTP)', () => {
  jest.setTimeout(60000);

  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let usuarioAdminId: string;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenForn: string;
  let usuarioFornId: string;
  let perfilFornId: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: async () => ({
          totalHits: 0,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    const sufixo = Math.random().toString(36).substring(2, 8);

    // 1. Cadastra Admin
    const emailAdmin = `admin_${sufixo}@teste.combina.dev`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    const adminUser = await prisma.usuario.create({
      data: {
        nome: 'Admin Teste',
        email: emailAdmin,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    usuarioAdminId = adminUser.id;

    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: emailAdmin,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Cadastra Organizador
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Mariana Organizadora',
      email: `mariana_${sufixo}@teste.combina.dev`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
      aceiteTermosVersao: '1.0',
    });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 3. Cadastra Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carlos Buffet',
      email: `forn_${sufixo}@teste.combina.dev`,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
      aceiteTermosVersao: '1.0',
    });
    tokenForn = resForn.body.accessToken;
    usuarioFornId = resForn.body.usuario.id;

    const perfilForn = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: `Carlos Gastronomia ${sufixo}`,
        descricao: 'Buffet completo para eventos.',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornId = perfilForn.id;
  });

  describe('Controle de Acesso (Segurança)', () => {
    it('deve rejeitar acesso com 401 sem token de autenticação', async () => {
      await request(app.getHttpServer()).get('/admin/atencao').expect(401);
      await request(app.getHttpServer()).get('/admin/financeiro/resumo').expect(401);
      await request(app.getHttpServer()).get('/admin/financeiro/movimentos').expect(401);
      await request(app.getHttpServer()).get('/admin/contratacoes').expect(401);
      await request(app.getHttpServer()).get('/admin/eventos/agenda').expect(401);
      await request(app.getHttpServer()).get('/admin/relatorios/contratacoes.csv').expect(401);
    });

    it('deve rejeitar acesso com 403 para usuário organizador', async () => {
      await request(app.getHttpServer())
        .get('/admin/atencao')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/financeiro/resumo')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/contratacoes')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/relatorios/contratacoes.csv')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);
    });

    it('deve rejeitar acesso com 403 para usuário fornecedor', async () => {
      await request(app.getHttpServer())
        .get('/admin/atencao')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/financeiro/resumo')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/contratacoes')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/relatorios/fornecedores.csv')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);
    });
  });

  describe('GET /admin/atencao', () => {
    it('deve retornar contadores e itens categorizados por prioridade e urgência', async () => {
      // 1. Cria fornecedor pendente há mais de 48h (e outro há mais de 72h)
      const uFornPendente = await prisma.usuario.create({
        data: {
          nome: 'Fornecedor Pendente',
          email: `pendente_${Date.now()}@teste.com`,
          senhaHash: 'hash',
          perfil: 'FORNECEDOR',
        },
      });

      await prisma.perfilFornecedor.create({
        data: {
          usuarioId: uFornPendente.id,
          nomeComercial: 'Decorações Esperando',
          descricao: 'Decoração floral',
          cidade: 'Campinas',
          uf: 'SP',
          municipioId: 3509502,
          statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
          criadoEm: new Date(Date.now() - 80 * 3600 * 1000), // > 72h -> ALTA
        },
      });

      // 2. Cria denúncia aberta
      await prisma.denuncia.create({
        data: {
          denuncianteId: usuarioOrgId,
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornId,
          motivo: 'SPAM',
          descricao: 'Spam insistente',
          status: StatusDenuncia.ABERTA,
        },
      });

      // 3. Cria verificação pendente
      await prisma.verificacaoFornecedor.create({
        data: {
          perfilFornecedorId: perfilFornId,
          cnpj: '10.000.001/0001-20',
          razaoSocial: 'Carlos Gastronomia LTDA',
          telefoneVerificado: '(11) 98000-0000',
          comprovanteEnderecoDescricao: 'Comprovante fiscal',
          status: StatusVerificacao.PENDENTE,
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/atencao')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.contadores).toBeDefined();
      expect(res.body.contadores.fornecedoresAguardando).toBeGreaterThanOrEqual(1);
      expect(res.body.contadores.denunciasAbertas).toBeGreaterThanOrEqual(1);
      expect(res.body.contadores.verificacoesPendentes).toBeGreaterThanOrEqual(1);
      expect(res.body.contadores.total).toBeGreaterThanOrEqual(3);

      expect(Array.isArray(res.body.itens)).toBe(true);
      expect(res.body.itens.length).toBeGreaterThanOrEqual(3);

      const itemFornecedor = res.body.itens.find((i: any) => i.tipo === 'FORNECEDOR_PENDENTE');
      expect(itemFornecedor).toBeDefined();
      expect(itemFornecedor.prioridade).toBe('ALTA');
      expect(itemFornecedor.link).toContain('/admin/fornecedores');
    });
  });

  describe('GET /admin/financeiro/resumo e /admin/financeiro/movimentos', () => {
    it('deve calcular valores em custódia, a liberar e séries temporais', async () => {
      // Cria evento e contratação ativa com pagamento em custódia
      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Casamento Teste Fin',
          data: new Date(Date.now() + 30 * 24 * 3600 * 1000),
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        },
      });

      const solicitacao = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Gostaria de orçamento',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao.id,
          valor: 10000,
          percentualSinal: 40,
          valorSinal: 4000,
          saldoRestante: 6000,
          descricao: 'Buffet completo',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacao = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          propostaId: proposta.id,
          valor: 10000,
          percentualSinal: 40,
          valorSinal: 4000,
          saldoRestante: 6000,
          status: StatusContratacao.ATIVA,
          sinalPagoEm: new Date(),
        },
      });

      await prisma.pagamento.create({
        data: {
          contratacaoId: contratacao.id,
          valor: 4000,
          tipo: TipoPagamento.PAGAMENTO,
          status: StatusPagamento.PAGO,
          modo: ModoPagamento.SIMULADO,
          forma: FormaPagamento.PIX,
          repassadoEm: null,
        },
      });

      const resResumo = await request(app.getHttpServer())
        .get('/admin/financeiro/resumo?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resResumo.body.periodo).toBe('30d');
      expect(resResumo.body.totais).toBeDefined();
      expect(resResumo.body.totais.emCustodia).toBeGreaterThanOrEqual(4000);
      expect(resResumo.body.totais.taxaPlataforma).toBe(0);
      expect(Array.isArray(resResumo.body.series)).toBe(true);

      const resMovimentos = await request(app.getHttpServer())
        .get('/admin/financeiro/movimentos?periodo=30d&porPagina=10')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resMovimentos.body.dados).toBeDefined();
      expect(resMovimentos.body.total).toBeGreaterThanOrEqual(1);
      const mov = resMovimentos.body.dados.find((m: any) => m.contratacaoId === contratacao.id);
      expect(mov).toBeDefined();
      expect(mov.valor).toBe(4000);
      expect(mov.fornecedor.nomeComercial).toContain('Carlos Gastronomia');
    });
  });

  describe('GET /admin/contratacoes e /admin/eventos/agenda', () => {
    it('deve calcular sinais de risco de contratações e permitir filtro por risco', async () => {
      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Festa com Risco',
          data: new Date(Date.now() + 2 * 24 * 3600 * 1000), // Em 2 dias!
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        },
      });

      const solicitacao = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Pedido urgente',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao.id,
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 3000,
          descricao: 'Serviço com saldo vencido',
          validaAte: new Date(),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacao = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          propostaId: proposta.id,
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 3000,
          status: StatusContratacao.ATIVA,
          sinalPagoEm: new Date(Date.now() - 10 * 24 * 3600 * 1000),
          saldoVenceEm: new Date(Date.now() - 2 * 24 * 3600 * 1000), // Saldo vencido há 2 dias!
          saldoPagoEm: null,
        },
      });

      const resContratacoes = await request(app.getHttpServer())
        .get('/admin/contratacoes?risco=SALDO_VENCIDO')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resContratacoes.body.dados).toBeDefined();
      const item = resContratacoes.body.dados.find((c: any) => c.id === contratacao.id);
      expect(item).toBeDefined();
      expect(item.riscos).toContain('SALDO_VENCIDO');
      expect(item.riscos).toContain('EVENTO_PROXIMO_PENDENTE');

      // Testa agenda de eventos
      const hojeIso = new Date().toISOString().slice(0, 10);
      const ateIso = new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().slice(0, 10);

      const resAgenda = await request(app.getHttpServer())
        .get(`/admin/eventos/agenda?de=${hojeIso}&ate=${ateIso}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resAgenda.body.eventos).toBeDefined();
      const ev = resAgenda.body.eventos.find((e: any) => e.id === evento.id);
      expect(ev).toBeDefined();
      expect(ev.totalContratacoesAtivas).toBe(1);
      expect(ev.valorTotalContratado).toBe(5000);
      expect(ev.alertas.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Relatórios CSV (/admin/relatorios/*.csv)', () => {
    it('deve exportar contratacoes.csv com UTF-8 BOM, cabeçalhos em português e sem dados sensíveis', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/relatorios/contratacoes.csv?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="relatorio-contratacoes-');

      const textoCsv = res.text;
      // Começa com BOM \uFEFF
      expect(textoCsv.charCodeAt(0)).toBe(0xfeff);

      // Separador ; e cabeçalhos em português
      expect(textoCsv).toContain('ID Contratação;Data Criação;Evento;Data Evento;Organizador');

      // Sem dados sensíveis
      expect(textoCsv).not.toContain('senhaHash');
      expect(textoCsv).not.toContain('tokenHash');
      expect(textoCsv).not.toContain('password');

      // Verifica auditoria registrada
      const logAuditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'DADOS_EXPORTADOS',
          atorId: usuarioAdminId,
          alvoTipo: 'relatorio',
        },
      });
      expect(logAuditoria).toBeDefined();
    });

    it('deve exportar financeiro.csv com formato válido', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/relatorios/financeiro.csv?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text.charCodeAt(0)).toBe(0xfeff);
      expect(res.text).toContain('ID Movimento;Data;Tipo;Contratação;Evento;Organizador');
    });

    it('deve exportar usuarios.csv sem vazar senhas ou tokens', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/relatorios/usuarios.csv?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text.charCodeAt(0)).toBe(0xfeff);
      expect(res.text).toContain('ID Usuário;Nome;Email;Perfil;Criado Em;Bloqueado');
      expect(res.text).not.toContain('senhaHash');
      expect(res.text).not.toContain('tokenRecuperacao');
    });

    it('deve exportar fornecedores.csv com indicadores de verificação e resposta rápida', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/relatorios/fornecedores.csv?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text.charCodeAt(0)).toBe(0xfeff);
      expect(res.text).toContain('ID Fornecedor;Nome Comercial;Email;Telefone;Cidade;UF;Bairro;Status Aprovação;Verificado;Responde Rápido');
      expect(res.text).toContain('Carlos Gastronomia');
    });
  });
});
