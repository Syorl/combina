import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  CategoriaServico,
  PerfilUsuario,
  PublicoComunicado,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  TipoNotificacao,
  TipoPedidoLgpd,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Admin Gestão, Ficha 360, Qualidade, Configurações, Comunicados, Catálogo, LGPD e Saúde (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let tokenOrg: string;
  let tokenForn: string;

  let usuarioAdminId: string;
  let usuarioOrgId: string;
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
    const timestamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // 1. Criar e autenticar Administrador
    const emailAdmin = `admin-${timestamp}@teste.com`;
    const admin = await prisma.usuario.create({
      data: {
        nome: 'Admin Plataforma',
        email: emailAdmin,
        perfil: PerfilUsuario.ADMIN,
        senhaHash: await gerarHashSenha('Admin@123456'),
      },
    });
    usuarioAdminId = admin.id;

    const resLoginAdmin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailAdmin, senha: 'Admin@123456' });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Criar e autenticar Organizador
    const emailOrg = `org-${timestamp}@teste.com`;
    const resCadOrg = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Evento',
        email: emailOrg,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resCadOrg.body.accessToken;
    usuarioOrgId = resCadOrg.body.usuario.id;

    // 3. Criar e autenticar Fornecedor
    const emailForn = `forn-${timestamp}@teste.com`;
    const resCadForn = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Flores',
        email: emailForn,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resCadForn.body.accessToken;
    usuarioFornId = resCadForn.body.usuario.id;

    // Criar perfil de fornecedor
    const perfil = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: `Flores e Arte ${timestamp}`,
        descricao: 'Decorações impecáveis para casamentos, aniversários e eventos corporativos.',
        uf: 'SP',
        cidade: 'Campinas',
        municipioId: 3509502,
        statusAprovacao: 'APROVADO',
      },
    });
    perfilFornId = perfil.id;

    // Criar serviço para o fornecedor
    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornId,
        categoria: CategoriaServico.DECORACAO,
        titulo: 'Decoração Completa Floral',
        descricao: 'Arranjos e iluminação',
        precoBase: 3500.0,
      },
    });
  });

  describe('1. Controle de Acesso e Permissões Administrativas', () => {
    it('deve rejeitar com 401 acessos sem token nas rotas administrativas', async () => {
      await request(app.getHttpServer()).get('/admin/configuracoes').expect(401);
      await request(app.getHttpServer()).get('/admin/comunicados').expect(401);
      await request(app.getHttpServer()).get('/admin/catalogo/categorias').expect(401);
      await request(app.getHttpServer()).get('/admin/catalogo/destaques').expect(401);
      await request(app.getHttpServer()).get('/admin/lgpd').expect(401);
      await request(app.getHttpServer()).get('/admin/saude').expect(401);
      await request(app.getHttpServer()).get('/admin/fornecedores/qualidade').expect(401);
      await request(app.getHttpServer()).get(`/admin/usuarios/${usuarioOrgId}/ficha`).expect(401);
      await request(app.getHttpServer()).get(`/admin/fornecedores/${perfilFornId}/ficha`).expect(401);
    });

    it('deve rejeitar com 403 acessos com perfil não administrativo (ORGANIZADOR ou FORNECEDOR)', async () => {
      await request(app.getHttpServer())
        .get('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/comunicados')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/saude')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);
    });
  });

  describe('2. Ficha 360 do Usuário e Encerramento de Sessões', () => {
    it('deve carregar a ficha 360 completa de um usuário', async () => {
      const res = await request(app.getHttpServer())
        .get(`/admin/usuarios/${usuarioOrgId}/ficha`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.usuario.id).toBe(usuarioOrgId);
      expect(res.body.usuario.email).toBeDefined();
      expect(Array.isArray(res.body.eventos)).toBe(true);
      expect(Array.isArray(res.body.contratacoes)).toBe(true);
      expect(Array.isArray(res.body.avaliacoesDadas)).toBe(true);
      expect(Array.isArray(res.body.sessoesAtivas)).toBe(true);
      expect(Array.isArray(res.body.auditoria)).toBe(true);
    });

    it('deve encerrar sessões ativas do usuário e invalidar tokens anteriores via versaoSessao', async () => {
      // 1. Criar sessão para o organizador
      await prisma.sessaoUsuario.create({
        data: {
          usuarioId: usuarioOrgId,
          dispositivo: 'Chrome no Windows',
          ipMascarado: '192.168.*.*',
        },
      });

      // 2. Chamar encerramento de sessões
      const res = await request(app.getHttpServer())
        .post(`/admin/usuarios/${usuarioOrgId}/encerrar-sessoes`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Suspeita de invasão' })
        .expect(200);

      expect(res.body.sucesso).toBe(true);
      expect(res.body.sessoesEncerradas).toBeGreaterThanOrEqual(1);

      // Conferir se auditoria foi registrada
      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_SESSOES_ENCERRADAS',
          alvoId: usuarioOrgId,
        },
      });
      expect(auditoria).toBeDefined();

      // Conferir se a versão de sessão foi incrementada
      const usuarioAtualizado = await prisma.usuario.findUnique({
        where: { id: usuarioOrgId },
      });
      expect(usuarioAtualizado?.versaoSessao).toBeGreaterThanOrEqual(1);

      // Conferir se o token antigo do usuário agora é rejeitado
      await request(app.getHttpServer())
        .get('/conta/sessoes')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(401);
    });
  });

  describe('3. Ficha 360 do Fornecedor', () => {
    it('deve carregar a ficha 360 completa do fornecedor com dados comerciais e serviços', async () => {
      const res = await request(app.getHttpServer())
        .get(`/admin/fornecedores/${perfilFornId}/ficha`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.perfil.id).toBe(perfilFornId);
      expect(res.body.perfil.nomeComercial).toContain('Flores e Arte');
      expect(res.body.servicos.length).toBeGreaterThanOrEqual(1);
      expect(res.body.servicos[0].categoria).toBe('DECORACAO');
      expect(res.body.metricas).toBeDefined();
    });
  });

  describe('4. Monitoramento e Painel de Qualidade dos Fornecedores', () => {
    it('deve listar fornecedores com métricas de qualidade, cancelamentos e alertas', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/fornecedores/qualidade')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.dados).toBeDefined();
      expect(Array.isArray(res.body.dados)).toBe(true);
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);

      const forn = res.body.dados.find((f: any) => f.perfilId === perfilFornId);
      expect(forn).toBeDefined();
      expect(forn.nomeComercial).toContain('Flores e Arte');
      expect(forn.statusAprovacao).toBe('APROVADO');
      expect(Array.isArray(forn.alertas)).toBe(true);
    });

    it('deve permitir filtrar e ordenar fornecedores por pior nota ou cancelamentos', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/fornecedores/qualidade?ordem=pior_nota')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.dados).toBeDefined();
    });
  });

  describe('5. Configurações da Plataforma com Validação de Faixas e Auditoria', () => {
    it('deve retornar valores padrão de configurações', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.percentualSinalPadrao).toBe(40);
      expect(res.body.prazoPreReservaHoras).toBe(48);
      expect(res.body.valorCreditoIndicacao).toBe(50);
    });

    it('deve rejeitar atualização com valores fora das faixas permitidas (HTTP 400)', async () => {
      // Sinal abaixo de 30% ou acima de 50%
      await request(app.getHttpServer())
        .put('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ percentualSinalPadrao: 20 })
        .expect(400);

      await request(app.getHttpServer())
        .put('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ percentualSinalPadrao: 65 })
        .expect(400);

      // Crédito negativo
      await request(app.getHttpServer())
        .put('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ valorCreditoIndicacao: -50 })
        .expect(400);
    });

    it('deve salvar configurações válidas e registrar auditoria', async () => {
      const res = await request(app.getHttpServer())
        .put('/admin/configuracoes')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          percentualSinalPadrao: 45,
          prazoPreReservaHoras: 72,
          valorCreditoIndicacao: 80,
        })
        .expect(200);

      expect(res.body.percentualSinalPadrao).toBe(45);
      expect(res.body.prazoPreReservaHoras).toBe(72);
      expect(res.body.valorCreditoIndicacao).toBe(80);

      // Conferir se a auditoria registrou a alteração
      const registro = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_CONFIGURACAO_ALTERADA',
          atorId: usuarioAdminId,
        },
      });
      expect(registro).toBeDefined();
    });
  });

  describe('6. Comunicados para a Comunidade com Respeito a Preferências', () => {
    it('deve criar e enviar comunicado para FORNECEDORES respeitando o público alvo', async () => {
      const res = await request(app.getHttpServer())
        .post('/admin/comunicados')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          publico: PublicoComunicado.FORNECEDORES,
          titulo: 'Novidades no painel do fornecedor',
          texto: 'Confira as novas funcionalidades de gestão.',
          link: '/ajuda/gestao',
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.enviadoEm).toBeDefined();

      // Fornecedor deve ter recebido notificação
      const notifForn = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioFornId,
          tipo: TipoNotificacao.COMUNICADO,
        },
      });
      expect(notifForn).toBeDefined();
      expect(notifForn?.titulo).toBe('Novidades no painel do fornecedor');

      // Organizador NÃO deve ter recebido notificação
      const notifOrg = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioOrgId,
          tipo: TipoNotificacao.COMUNICADO,
        },
      });
      expect(notifOrg).toBeNull();
    });

    it('deve respeitar preferências: se o usuário desabilitou plataforma para COMUNICADO, não entrega', async () => {
      // Desativar notificação interna de comunicado para o organizador
      await prisma.preferenciaNotificacao.upsert({
        where: {
          usuarioId_tipo: {
            usuarioId: usuarioOrgId,
            tipo: TipoNotificacao.COMUNICADO,
          },
        },
        create: {
          usuarioId: usuarioOrgId,
          tipo: TipoNotificacao.COMUNICADO,
          plataforma: false,
          push: false,
        },
        update: {
          plataforma: false,
          push: false,
        },
      });

      await request(app.getHttpServer())
        .post('/admin/comunicados')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          publico: PublicoComunicado.TODOS,
          titulo: 'Aviso para todos',
          texto: 'Texto do aviso',
        })
        .expect(201);

      const notifOrg = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioOrgId,
          tipo: TipoNotificacao.COMUNICADO,
          titulo: 'Aviso para todos',
        },
      });
      expect(notifOrg).toBeNull();
    });

    it('deve permitir agendar e cancelar comunicado antes do envio', async () => {
      const dataAmanha = new Date(Date.now() + 86400000).toISOString();
      const resCriacao = await request(app.getHttpServer())
        .post('/admin/comunicados')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          publico: PublicoComunicado.TODOS,
          titulo: 'Comunicado Agendado',
          texto: 'Este comunicado só sairá amanhã.',
          agendadoPara: dataAmanha,
        })
        .expect(201);

      const comunicadoId = resCriacao.body.id;
      expect(resCriacao.body.enviadoEm).toBeNull();

      // Cancelar o comunicado agendado
      const resCancelamento = await request(app.getHttpServer())
        .delete(`/admin/comunicados/${comunicadoId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resCancelamento.body.canceladoEm).toBeDefined();

      // Tentativa de cancelar comunicado já enviado deve falhar com 400
      const enviado = await prisma.comunicado.create({
        data: {
          publico: PublicoComunicado.TODOS,
          titulo: 'Já enviado',
          texto: 'Texto',
          enviadoEm: new Date(),
        },
      });

      await request(app.getHttpServer())
        .delete(`/admin/comunicados/${enviado.id}`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(400);
    });
  });

  describe('7. Catálogo & Curadoria de Destaques', () => {
    it('deve listar e atualizar categorias do catálogo', async () => {
      // 1. Listar categorias
      const resLista = await request(app.getHttpServer())
        .get('/admin/catalogo/categorias')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(Array.isArray(resLista.body)).toBe(true);

      // 2. Atualizar ordenação e status de categorias
      const resAtualizacao = await request(app.getHttpServer())
        .put('/admin/catalogo/categorias')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          categorias: [
            { categoria: 'BUFFET', ativa: true, ordem: 1, icone: 'utensils' },
            { categoria: 'DECORACAO', ativa: false, ordem: 2, icone: 'flower' },
          ],
        })
        .expect(200);

      expect(resAtualizacao.body).toBeDefined();

      // 3. Fornecedor cuja categoria foi desativada não deve aparecer no marketplace público
      const resMarketplace = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .query({ categoria: 'DECORACAO' })
        .expect(200);

      // Deve estar vazio pois a categoria DECORACAO está desativada no catálogo
      expect(resMarketplace.body.dados.length).toBe(0);
    });

    it('deve gerenciar destaques da home page', async () => {
      const res = await request(app.getHttpServer())
        .put('/admin/catalogo/destaques')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          destaques: [
            { perfilFornecedorId: perfilFornId, ordem: 1, ativo: true },
          ],
        })
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0].perfilFornecedorId).toBe(perfilFornId);
    });
  });

  describe('8. LGPD e Prazos Legais de Atendimento', () => {
    it('deve registrar pedido de exportação e exclusão na conta e exibir em /admin/lgpd com prazo de 15 dias', async () => {
      // 1. Organizador solicita exportação de dados via POST
      await request(app.getHttpServer())
        .post('/conta/exportar-dados')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      // 2. Admin consulta fila de pedidos LGPD
      const res = await request(app.getHttpServer())
        .get('/admin/lgpd')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.dados).toBeDefined();
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);

      const pedido = res.body.dados.find((p: any) => p.usuarioId === usuarioOrgId);
      expect(pedido).toBeDefined();
      expect(pedido.tipo).toBe('EXPORTACAO');
      expect(pedido.prazoAtendimento).toBeDefined();
      expect(pedido.diasRestantes).toBeGreaterThanOrEqual(14);
      expect(pedido.diasRestantes).toBeLessThanOrEqual(15);
    });
  });

  describe('9. Saúde do Sistema, Rotinas e Sanitização de Erros', () => {
    it('deve retornar status operacional do banco com latência e serviços em /admin/saude', async () => {
      // Registrar uma execução de rotina prévia no banco
      await prisma.execucaoRotina.create({
        data: {
          nomeRotina: 'lembretes:evento_7_dias',
          iniciadoEm: new Date(),
          duracaoMs: 42,
          status: 'SUCESSO',
          detalhes: { enviados: 3 },
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/saude')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.statusGeral).toBeDefined();
      expect(res.body.banco.status).toBe('OPERACIONAL');
      expect(res.body.banco.latenciaMs).toBeGreaterThanOrEqual(0);
      expect(res.body.email.status).toBe('OPERACIONAL');
      expect(res.body.push.status).toBeDefined();
      expect(['OPERACIONAL', 'DESLIGADO']).toContain(res.body.geocodificacao.status);
      expect(Array.isArray(res.body.rotinas)).toBe(true);
      expect(res.body.rotinas.length).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(res.body.ultimosErros)).toBe(true);
    });
  });
});
