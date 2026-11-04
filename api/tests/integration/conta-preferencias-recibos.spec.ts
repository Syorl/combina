import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  FormaPagamento,
  ModoPagamento,
  PerfilUsuario,
  StatusContratacao,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  TipoNotificacao,
  TipoPagamento,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { MailService } from '../../src/shared/mail/mail.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Conta, Preferências de Notificação, Silenciamento de Chat e Recibos (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let notificacoesService: NotificacoesService;

  const mockMailService = {
    enviar: jest.fn().mockResolvedValue(undefined),
  };

  let tokenOrg1: string;
  let usuarioOrg1Id: string;
  let tokenOrg2: string;
  let usuarioOrg2Id: string;
  let tokenForn: string;
  let usuarioFornId: string;
  let perfilFornId: string;
  let tokenTerceiro: string;
  let usuarioTerceiroId: string;

  let eventoOrg1Id: string;
  let solicitacaoId: string;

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
      .overrideProvider(MailService)
      .useValue(mockMailService)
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
    notificacoesService = app.get(NotificacoesService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    mockMailService.enviar.mockClear();
    const timestamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // Criar Organizador 1
    const emailOrg1 = `org1-${timestamp}@teste.com`;
    const resCadOrg1 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Um',
        email: emailOrg1,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    usuarioOrg1Id = resCadOrg1.body.usuario.id;
    const resLoginOrg1 = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailOrg1, senha: 'Senha@123456' });
    tokenOrg1 = resLoginOrg1.body.accessToken;

    // Criar Organizador 2
    const emailOrg2 = `org2-${timestamp}@teste.com`;
    const resCadOrg2 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Dois',
        email: emailOrg2,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    usuarioOrg2Id = resCadOrg2.body.usuario.id;
    const resLoginOrg2 = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailOrg2, senha: 'Senha@123456' });
    tokenOrg2 = resLoginOrg2.body.accessToken;

    // Criar Fornecedor
    const emailForn = `forn-${timestamp}@teste.com`;
    const resCadForn = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Som',
        email: emailForn,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    usuarioFornId = resCadForn.body.usuario.id;
    const resLoginForn = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailForn, senha: 'Senha@123456' });
    tokenForn = resLoginForn.body.accessToken;

    const perfilForn = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: `Buffet e Som ${timestamp}`,
        descricao: 'Buffet especializado em casamentos e formaturas',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: 'APROVADO',
      },
    });
    perfilFornId = perfilForn.id;

    // Criar Terceiro (outro usuário não envolvido)
    const emailTerceiro = `terceiro-${timestamp}@teste.com`;
    const resCadTerceiro = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Terceiro Curioso',
        email: emailTerceiro,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    usuarioTerceiroId = resCadTerceiro.body.usuario.id;
    const resLoginTerceiro = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailTerceiro, senha: 'Senha@123456' });
    tokenTerceiro = resLoginTerceiro.body.accessToken;

    // Criar Evento e Solicitação entre Org1 e Fornecedor
    const evento = await prisma.evento.create({
      data: {
        organizadorId: usuarioOrg1Id,
        nome: 'Casamento 2026',
        tipoEvento: 'Casamento',
        data: new Date('2026-12-10T18:00:00Z'),
        cidade: 'São Paulo',
        uf: 'SP',
      },
    });
    eventoOrg1Id = evento.id;

    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId: perfilFornId,
        status: StatusSolicitacao.PENDENTE,
        mensagem: 'Olá, gostaria de um orçamento para meu casamento.',
      },
    });
    solicitacaoId = solicitacao.id;
  });

  describe('1. GET /conta e PATCH /conta/perfil', () => {
    it('deve obter os dados da conta do usuário logado', async () => {
      const res = await request(app.getHttpServer())
        .get('/conta')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', usuarioOrg1Id);
      expect(res.body).toHaveProperty('nome', 'Organizador Um');
      expect(res.body).toHaveProperty('email');
      expect(res.body).toHaveProperty('perfil', PerfilUsuario.ORGANIZADOR);
      expect(res.body).toHaveProperty('telefone');
      expect(res.body).toHaveProperty('bio');
    });

    it('deve atualizar nome, telefone válido e bio', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Organizador Um Atualizado',
          telefone: '(11) 98765-4321',
          bio: 'Planejador de eventos e cerimoniais apaixonado por casamentos.',
        })
        .expect(200);

      expect(res.body.nome).toBe('Organizador Um Atualizado');
      expect(res.body.telefone).toBe('(11) 98765-4321');
      expect(res.body.bio).toBe('Planejador de eventos e cerimoniais apaixonado por casamentos.');

      // Conferir persistência via GET /conta
      const resGet = await request(app.getHttpServer())
        .get('/conta')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(resGet.body.nome).toBe('Organizador Um Atualizado');
      expect(resGet.body.telefone).toBe('(11) 98765-4321');
      expect(resGet.body.bio).toBe('Planejador de eventos e cerimoniais apaixonado por casamentos.');
    });

    it('deve rejeitar telefone com formato inválido com 400', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          telefone: '12345',
        })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringMatching(/telefone/i)]),
      );
    });

    it('deve rejeitar bio com mais de 280 caracteres com 400', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          bio: 'a'.repeat(281),
        })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringContaining('bio')]),
      );
    });

    it('deve rejeitar tentativa de alteração de email com 400 (campo não permitido)', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Nome Novo',
          email: 'novoemail@hack.com',
        })
        .expect(400);

      expect(JSON.stringify(res.body.message)).toContain('email');
    });

    it('deve rejeitar tentativa de alteração de perfil com 400', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          perfil: PerfilUsuario.ADMIN,
        })
        .expect(400);

      expect(JSON.stringify(res.body.message)).toContain('perfil');
    });

    it('deve rejeitar tentativa de alteração de status com 400', async () => {
      const res = await request(app.getHttpServer())
        .patch('/conta/perfil')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          status: 'ATIVO',
        })
        .expect(400);

      expect(JSON.stringify(res.body.message)).toContain('status');
    });
  });

  describe('2. Preferências de Notificação (GET /conta/preferencias-notificacao e PUT)', () => {
    it('deve listar preferências padrão (tudo ligado na plataforma, e-mail só tipos críticos)', async () => {
      const res = await request(app.getHttpServer())
        .get('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(20);

      // MENSAGEM_RECEBIDA por padrão: plataforma=true, email=false
      const prefMsg = res.body.find((p: any) => p.tipo === TipoNotificacao.MENSAGEM_RECEBIDA);
      expect(prefMsg).toBeDefined();
      expect(prefMsg.plataforma).toBe(true);
      expect(prefMsg.email).toBe(false);

      // SINAL_PAGO por padrão: plataforma=true, email=true
      const prefSinal = res.body.find((p: any) => p.tipo === TipoNotificacao.SINAL_PAGO);
      expect(prefSinal).toBeDefined();
      expect(prefSinal.plataforma).toBe(true);
      expect(prefSinal.email).toBe(true);

      // FORNECEDOR_SUSPENSO (segurança): plataforma=true, email=true
      const prefSusp = res.body.find((p: any) => p.tipo === TipoNotificacao.FORNECEDOR_SUSPENSO);
      expect(prefSusp).toBeDefined();
      expect(prefSusp.plataforma).toBe(true);
      expect(prefSusp.email).toBe(true);
    });

    it('deve atualizar preferências do usuário via PUT', async () => {
      const res = await request(app.getHttpServer())
        .put('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          preferencias: [
            {
              tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
              plataforma: false,
              email: false,
            },
            {
              tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
              plataforma: true,
              email: true,
            },
          ],
        })
        .expect(200);

      const prefMsg = res.body.find((p: any) => p.tipo === TipoNotificacao.MENSAGEM_RECEBIDA);
      expect(prefMsg.plataforma).toBe(false);
      expect(prefMsg.email).toBe(false);

      const prefSol = res.body.find((p: any) => p.tipo === TipoNotificacao.SOLICITACAO_RECEBIDA);
      expect(prefSol.plataforma).toBe(true);
      expect(prefSol.email).toBe(true);
    });

    it('não deve permitir desligar tipos de segurança obrigatórios', async () => {
      const res = await request(app.getHttpServer())
        .put('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          preferencias: [
            {
              tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
              plataforma: false,
              email: false,
            },
            {
              tipo: TipoNotificacao.VERIFICACAO_REJEITADA,
              plataforma: false,
              email: false,
            },
          ],
        })
        .expect(200);

      const prefSusp = res.body.find((p: any) => p.tipo === TipoNotificacao.FORNECEDOR_SUSPENSO);
      expect(prefSusp.plataforma).toBe(true);
      expect(prefSusp.email).toBe(true);

      const prefVerif = res.body.find((p: any) => p.tipo === TipoNotificacao.VERIFICACAO_REJEITADA);
      expect(prefVerif.plataforma).toBe(true);
      expect(prefVerif.email).toBe(true);
    });
  });

  describe('3. NotificacoesService respeitando preferências e segurança', () => {
    it('não deve salvar notificação na plataforma se usuário desabilitou', async () => {
      // Desabilitar MENSAGEM_RECEBIDA
      await request(app.getHttpServer())
        .put('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          preferencias: [
            {
              tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
              plataforma: false,
              email: false,
            },
          ],
        })
        .expect(200);

      const retorno = await notificacoesService.notificar({
        usuarioId: usuarioOrg1Id,
        tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        titulo: 'Nova mensagem',
        mensagem: 'Você recebeu uma mensagem',
        link: '/chat',
      });

      expect(retorno).toBeNull();

      // Checar que não criou registro no banco
      const notificacoesNoBanco = await prisma.notificacao.findMany({
        where: {
          usuarioId: usuarioOrg1Id,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      });
      expect(notificacoesNoBanco).toHaveLength(0);
      expect(mockMailService.enviar).not.toHaveBeenCalled();
    });

    it('deve sempre notificar na plataforma e por e-mail para tipos de segurança', async () => {
      const retorno = await notificacoesService.notificar({
        usuarioId: usuarioOrg1Id,
        tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
        titulo: 'Conta suspensa',
        mensagem: 'Aviso importante de segurança',
        link: '/conta',
      });

      expect(retorno).not.toBeNull();
      expect(retorno?.tipo).toBe(TipoNotificacao.FORNECEDOR_SUSPENSO);

      const notificacaoNoBanco = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioOrg1Id,
          tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
        },
      });
      expect(notificacaoNoBanco).not.toBeNull();

      // MailService foi chamado para enviar e-mail de segurança
      expect(mockMailService.enviar).toHaveBeenCalledWith(
        expect.objectContaining({
          assunto: 'Conta suspensa',
        }),
      );
    });
  });

  describe('4. Silenciar chat por conversa (/solicitacoes/:id/silenciar)', () => {
    it('deve retornar 404 se um terceiro tentar silenciar a conversa', async () => {
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .expect(404);
    });

    it('deve retornar 404 se um terceiro tentar desilenciar a conversa', async () => {
      await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .expect(404);
    });

    it('deve retornar 404 se um terceiro tentar obter o estado de silenciamento', async () => {
      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .expect(404);
    });

    it('deve refletir o ciclo silenciar -> true -> reativar -> false nas rotas GET de solicitacao, mensagens e silenciar', async () => {
      // 1. Estado inicial (não silenciada)
      const rGetSilenciarInicial = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSilenciarInicial.body).toEqual({ silenciada: false });

      const rGetSolicitacaoInicial = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSolicitacaoInicial.body.silenciada).toBe(false);

      const rGetMensagensInicial = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetMensagensInicial.body.silenciada).toBe(false);

      // 2. Silenciar conversa pelo organizador
      const resPost = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(resPost.body).toEqual({ silenciada: true });

      // Verificar que o estado passou a ser true para o organizador
      const rGetSilenciarAtivo = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSilenciarAtivo.body).toEqual({ silenciada: true });

      const rGetSolicitacaoAtivo = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSolicitacaoAtivo.body.silenciada).toBe(true);

      const rGetMensagensAtivo = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetMensagensAtivo.body.silenciada).toBe(true);

      // O fornecedor ainda vê silenciada = false (silenciamento é individual)
      const rGetSilenciarForn = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(rGetSilenciarForn.body).toEqual({ silenciada: false });

      const rGetSolicitacaoForn = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(rGetSolicitacaoForn.body.silenciada).toBe(false);

      const rGetMensagensForn = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(rGetMensagensForn.body.silenciada).toBe(false);

      // 3. Reativar conversa pelo organizador
      const resDelete = await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(resDelete.body).toEqual({ silenciada: false });

      // Verificar que o estado voltou para false
      const rGetSilenciarReativado = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSilenciarReativado.body).toEqual({ silenciada: false });

      const rGetSolicitacaoReativado = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSolicitacaoReativado.body.silenciada).toBe(false);

      const rGetMensagensReativado = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetMensagensReativado.body.silenciada).toBe(false);
    });

    it('fornecedor pode silenciar e reativar a conversa para si', async () => {
      // Fornecedor silencia
      const resPost = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(resPost.body).toEqual({ silenciada: true });

      const rGetSilenciarForn = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(rGetSilenciarForn.body).toEqual({ silenciada: true });

      // Organizador não é afetado
      const rGetSilenciarOrg = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(rGetSilenciarOrg.body).toEqual({ silenciada: false });

      // Fornecedor desilencia
      const resDelete = await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(resDelete.body).toEqual({ silenciada: false });

      const rGetSilenciarFornDepois = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);
      expect(rGetSilenciarFornDepois.body).toEqual({ silenciada: false });
    });

    it('organizador silencia a conversa com sucesso (POST e DELETE idempotente)', async () => {
      const resPost = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(resPost.body).toEqual({ silenciada: true });

      // Silenciar novamente (idempotente)
      const resPost2 = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(resPost2.body).toEqual({ silenciada: true });

      // Desilenciar conversa
      const resDelete = await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(resDelete.body).toEqual({ silenciada: false });
    });

    it('conversa silenciada pelo organizador NÃO deve gerar notificação MENSAGEM_RECEBIDA', async () => {
      // 1. Silenciar a conversa para Org 1
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      // 2. Fornecedor envia mensagem no chat
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          texto: 'Olá organizador, esta mensagem não deve notificar!',
        })
        .expect(201);

      // 3. Verificar que NÃO foi criada notificação para o Org 1
      const notifOrg1 = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioOrg1Id,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      });
      expect(notifOrg1).toBeNull();

      // 4. Org 1 remove o silenciamento
      await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      // 5. Fornecedor envia nova mensagem no chat
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          texto: 'Agora você deve ser notificado!',
        })
        .expect(201);

      // 6. Verificar que AGORA a notificação foi criada para Org 1
      const notifOrg1Depois = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioOrg1Id,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      });
      expect(notifOrg1Depois).not.toBeNull();
      expect(notifOrg1Depois?.link).toContain(solicitacaoId);
    });
  });

  describe('5. GET /conta/recibos (Pagamentos com recibo CMB do organizador)', () => {
    it('deve listar apenas os recibos do próprio organizador de forma paginada', async () => {
      // Criar Proposta e Contratação para Org 1
      const propostaOrg1 = await prisma.proposta.create({
        data: {
          solicitacaoId,
          valor: 3000,
          descricao: 'Serviço completo de som',
          validaAte: new Date('2026-12-31T23:59:59Z'),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacaoOrg1 = await prisma.contratacao.create({
        data: {
          eventoId: eventoOrg1Id,
          perfilFornecedorId: perfilFornId,
          propostaId: propostaOrg1.id,
          valor: 3000,
          status: StatusContratacao.ATIVA,
        },
      });

      // Pagamento com recibo para Org 1
      await prisma.pagamento.create({
        data: {
          contratacaoId: contratacaoOrg1.id,
          tipo: TipoPagamento.PAGAMENTO,
          valor: 3000,
          forma: FormaPagamento.PIX,
          modo: ModoPagamento.SIMULADO,
          status: StatusPagamento.PAGO,
          recibo: 'CMB-000001',
        },
      });

      // Pagamento SEM recibo para Org 1 (não deve vir na lista)
      await prisma.pagamento.create({
        data: {
          contratacaoId: contratacaoOrg1.id,
          tipo: TipoPagamento.SALDO,
          valor: 500,
          forma: FormaPagamento.BOLETO,
          modo: ModoPagamento.SIMULADO,
          status: StatusPagamento.EM_CUSTODIA,
        },
      });

      // Criar Evento e Contratação para Org 2 com outro recibo
      const eventoOrg2 = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrg2Id,
          nome: 'Festa Org 2',
          tipoEvento: 'Aniversário',
          data: new Date('2026-11-20T20:00:00Z'),
          cidade: 'São Paulo',
          uf: 'SP',
        },
      });

      const solicitacaoOrg2 = await prisma.solicitacao.create({
        data: {
          eventoId: eventoOrg2.id,
          perfilFornecedorId: perfilFornId,
          status: StatusSolicitacao.PENDENTE,
          mensagem: 'Solicitação festa 2',
        },
      });

      const propostaOrg2 = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacaoOrg2.id,
          valor: 4000,
          descricao: 'Proposta Org 2',
          validaAte: new Date('2026-12-31T23:59:59Z'),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacaoOrg2 = await prisma.contratacao.create({
        data: {
          eventoId: eventoOrg2.id,
          perfilFornecedorId: perfilFornId,
          propostaId: propostaOrg2.id,
          valor: 4000,
          status: StatusContratacao.ATIVA,
        },
      });

      // Recibo de Org 2
      await prisma.pagamento.create({
        data: {
          contratacaoId: contratacaoOrg2.id,
          tipo: TipoPagamento.PAGAMENTO,
          valor: 4000,
          forma: FormaPagamento.PIX,
          modo: ModoPagamento.SIMULADO,
          status: StatusPagamento.PAGO,
          recibo: 'CMB-000002',
        },
      });

      // Org 1 busca recibos
      const resOrg1 = await request(app.getHttpServer())
        .get('/conta/recibos?pagina=1&porPagina=10')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(resOrg1.body.total).toBe(1);
      expect(resOrg1.body.dados).toHaveLength(1);
      expect(resOrg1.body.dados[0].recibo).toBe('CMB-000001');
      expect(resOrg1.body.dados[0].contratacao.evento.nome).toBe('Casamento 2026');

      // Org 2 busca recibos
      const resOrg2 = await request(app.getHttpServer())
        .get('/conta/recibos')
        .set('Authorization', `Bearer ${tokenOrg2}`)
        .expect(200);

      expect(resOrg2.body.total).toBe(1);
      expect(resOrg2.body.dados).toHaveLength(1);
      expect(resOrg2.body.dados[0].recibo).toBe('CMB-000002');
    });
  });

  describe('6. GET /conta/creditos (Saldo e histórico de créditos do organizador)', () => {
    it('deve retornar saldo ativo e histórico de créditos', async () => {
      const dataFutura = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // +30 dias
      const dataPassada = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000); // -5 dias

      // Crédito 1: ativo, saldo 250
      await prisma.creditoOrganizador.create({
        data: {
          organizadorId: usuarioOrg1Id,
          valor: 250,
          saldo: 250,
          expiraEm: dataFutura,
        },
      });

      // Crédito 2: ativo, saldo 100
      await prisma.creditoOrganizador.create({
        data: {
          organizadorId: usuarioOrg1Id,
          valor: 150,
          saldo: 100,
          expiraEm: dataFutura,
        },
      });

      // Crédito 3: expirado com saldo 50 (não deve somar no saldo ativo)
      await prisma.creditoOrganizador.create({
        data: {
          organizadorId: usuarioOrg1Id,
          valor: 50,
          saldo: 50,
          expiraEm: dataPassada,
        },
      });

      // Crédito 4: saldo 0 (totalmente usado)
      await prisma.creditoOrganizador.create({
        data: {
          organizadorId: usuarioOrg1Id,
          valor: 80,
          saldo: 0,
          expiraEm: dataFutura,
          usadoEm: new Date(),
        },
      });

      const res = await request(app.getHttpServer())
        .get('/conta/creditos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(res.body).toHaveProperty('saldoAtivo', 350); // 250 + 100
      expect(res.body).toHaveProperty('historico');
      expect(res.body.historico).toHaveLength(4);
      expect(res.body.historico[0]).toHaveProperty('valor');
      expect(res.body.historico[0]).toHaveProperty('saldo');
      expect(res.body.historico[0]).toHaveProperty('expiraEm');
    });
  });
});
