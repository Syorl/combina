import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  PapelAvaliacao,
  PerfilUsuario,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  TipoNotificacao,
} from '../../src/generated/prisma/client';
import { ChatService } from '../../src/modules/chat/service/chat.service';
import { LembretesCronService } from '../../src/modules/notificacoes/service/lembretes-cron.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PushService } from '../../src/modules/notificacoes/service/push.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Notificações Push (Web Push) e Lembretes (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pushService: PushService;
  let notificacoesService: NotificacoesService;
  let lembretesCronService: LembretesCronService;
  let chatService: ChatService;

  let tokenOrg: string;
  let tokenForn: string;
  let orgUsuarioId: string;
  let fornUsuarioId: string;
  let perfilFornId: string;
  let eventoId: string;
  let solicitacaoId: string;

  // Fake Push Sender spy
  let enviosFake: Array<{ subscription: any; payload: any }>;
  let spyEnviarNotificacao: jest.SpyInstance;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    process.env.VAPID_PUBLICA = 'BEl62iUYgUivxIkv69yViEuiBIa40HVIiQ2aJzU8v';
    process.env.VAPID_PRIVADA = 'privada-fake-teste-32bytes-chave-1';
    process.env.VAPID_ASSUNTO = 'mailto:push@eventos.teste';

    const modulo: TestingModule = await Test.createTestingModule({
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

    app = modulo.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    pushService = app.get(PushService);
    notificacoesService = app.get(NotificacoesService);
    lembretesCronService = app.get(LembretesCronService);
    chatService = app.get(ChatService);

    // Garante que o pushService esteja ciente das chaves
    (pushService as any).chavePublica = process.env.VAPID_PUBLICA;
    (pushService as any).chavePrivada = process.env.VAPID_PRIVADA;
    (pushService as any).assunto = process.env.VAPID_ASSUNTO;
    (pushService as any).configurado = true;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    enviosFake = [];
    spyEnviarNotificacao = jest
      .spyOn(pushService, 'enviarNotificacao')
      .mockImplementation(async (subscription, payload) => {
        enviosFake.push({ subscription, payload: JSON.parse(payload) });
        return { statusCode: 201, body: '', headers: {} } as any;
      });

    // 1. Cadastrar Organizador
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador Push',
      email: 'org.push@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resOrg.body.accessToken;
    orgUsuarioId = resOrg.body.usuario.id;

    // 2. Cadastrar Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor Push',
      email: 'forn.push@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resForn.body.accessToken;
    fornUsuarioId = resForn.body.usuario.id;

    // Criar perfil do fornecedor
    const perfil = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: fornUsuarioId,
        nomeComercial: 'Buffet Fantástico',
        descricao: 'Buffet de alta qualidade',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornId = perfil.id;

    // Criar evento do organizador
    const evento = await prisma.evento.create({
      data: {
        organizadorId: orgUsuarioId,
        nome: 'Aniversário Push',
        data: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        status: StatusEvento.ATIVO,
      },
    });
    eventoId = evento.id;

    // Criar solicitação
    const sol = await prisma.solicitacao.create({
      data: {
        eventoId,
        perfilFornecedorId: perfilFornId,
        mensagem: 'Olá, gostaria de um orçamento',
      },
    });
    solicitacaoId = sol.id;
  });

  afterEach(() => {
    spyEnviarNotificacao.mockRestore();
  });

  describe('1. Rotas HTTP de Push (/notificacoes/push)', () => {
    it('GET /notificacoes/push/chave-publica deve retornar chave pública VAPID configurada', async () => {
      const res = await request(app.getHttpServer())
        .get('/notificacoes/push/chave-publica')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(res.body).toEqual({
        chavePublica: process.env.VAPID_PUBLICA,
      });
    });

    it('POST /notificacoes/push/inscricao deve salvar inscrição no banco de dados', async () => {
      const endpoint = 'https://fcm.googleapis.com/fcm/send/fake-endpoint-123';
      const res = await request(app.getHttpServer())
        .post('/notificacoes/push/inscricao')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          endpoint,
          keys: {
            p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9t0A3qcFrhp27dEJ',
            auth: 'tBHItJI5svbpez7KI4CCXg',
          },
          userAgent: 'Chrome on macOS',
        })
        .expect(201);

      expect(res.body.endpoint).toBe(endpoint);
      expect(res.body.usuarioId).toBe(orgUsuarioId);

      const doBanco = await prisma.inscricaoPush.findUnique({
        where: { endpoint },
      });
      expect(doBanco).toBeDefined();
      expect(doBanco?.p256dh).toBe('BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QT9t0A3qcFrhp27dEJ');
    });

    it('DELETE /notificacoes/push/inscricao deve remover inscrição pelo endpoint', async () => {
      const endpoint = 'https://fcm.googleapis.com/fcm/send/fake-delete-endpoint';
      await prisma.inscricaoPush.create({
        data: {
          usuarioId: orgUsuarioId,
          endpoint,
          p256dh: 'p256',
          auth: 'auth',
        },
      });

      await request(app.getHttpServer())
        .delete('/notificacoes/push/inscricao')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ endpoint })
        .expect(204);

      const doBanco = await prisma.inscricaoPush.findUnique({
        where: { endpoint },
      });
      expect(doBanco).toBeNull();
    });
  });

  describe('2. Preferências de Notificação (Push Canal)', () => {
    it('deve respeitar preferência de push: não envia push quando push: false', async () => {
      // 1. Cadastra aparelho para o organizador
      await prisma.inscricaoPush.create({
        data: {
          usuarioId: orgUsuarioId,
          endpoint: 'https://push.example.com/org-pref-false',
          p256dh: 'p256dh-val',
          auth: 'auth-val',
        },
      });

      // 2. Desativa push para PROPOSTA_RECEBIDA nas preferências
      await request(app.getHttpServer())
        .put('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          preferencias: [
            {
              tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
              plataforma: true,
              email: false,
              push: false,
            },
          ],
        })
        .expect(200);

      // 3. Dispara notificação de PROPOSTA_RECEBIDA
      await notificacoesService.notificar({
        usuarioId: orgUsuarioId,
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
        titulo: 'Nova proposta recebida',
        mensagem: 'Você recebeu uma nova proposta comercial.',
        link: `/eventos/${eventoId}/propostas`,
      });

      // Notificação interna gravada
      const notifs = await prisma.notificacao.findMany({
        where: { usuarioId: orgUsuarioId, tipo: TipoNotificacao.PROPOSTA_RECEBIDA },
      });
      expect(notifs.length).toBe(1);

      // Push NÃO enviado
      expect(enviosFake.length).toBe(0);
    });

    it('deve enviar push quando preferência push estiver ativa (padrão ou true)', async () => {
      // Inscrição para o organizador
      await prisma.inscricaoPush.create({
        data: {
          usuarioId: orgUsuarioId,
          endpoint: 'https://push.example.com/org-pref-true',
          p256dh: 'p256dh-val',
          auth: 'auth-val',
        },
      });

      // Ativa push explicitamente para SINAL_PAGO
      await request(app.getHttpServer())
        .put('/conta/preferencias-notificacao')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          preferencias: [
            {
              tipo: TipoNotificacao.SINAL_PAGO,
              plataforma: true,
              email: true,
              push: true,
            },
          ],
        })
        .expect(200);

      await notificacoesService.notificar({
        usuarioId: orgUsuarioId,
        tipo: TipoNotificacao.SINAL_PAGO,
        titulo: 'Sinal confirmado!',
        mensagem: 'O pagamento do sinal foi aprovado com sucesso.',
        link: `/organizador/contratacoes/123`,
      });

      expect(enviosFake.length).toBe(1);
      expect(enviosFake[0].payload).toEqual({
        titulo: 'Sinal confirmado!',
        mensagem: 'O pagamento do sinal foi aprovado com sucesso.',
        link: '/organizador/contratacoes/123',
        url: '/organizador/contratacoes/123',
        tipo: TipoNotificacao.SINAL_PAGO,
      });
    });
  });

  describe('3. Conversa Silenciada', () => {
    it('conversa silenciada não recebe push de mensagem', async () => {
      // Fornecedor inscreve aparelho para push
      const endpointForn = 'https://push.example.com/forn-chat-endpoint';
      await prisma.inscricaoPush.create({
        data: {
          usuarioId: fornUsuarioId,
          endpoint: endpointForn,
          p256dh: 'p256-forn',
          auth: 'auth-forn',
        },
      });

      // 1. Fornecedor silencia a conversa
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);

      // 2. Organizador envia uma mensagem no chat
      await chatService.enviar(orgUsuarioId, solicitacaoId, 'Olá, fornecedor! Está disponível?');

      // 3. Fornecedor NÃO deve receber push pois a conversa está silenciada
      expect(enviosFake.length).toBe(0);

      // 4. Fornecedor reativa a conversa (desilencia)
      await request(app.getHttpServer())
        .delete(`/solicitacoes/${solicitacaoId}/silenciar`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(200);

      // 5. Organizador envia outra mensagem
      await chatService.enviar(orgUsuarioId, solicitacaoId, 'Outra mensagem agora desilenciada');

      // 6. Fornecedor AGORA recebe push!
      expect(enviosFake.length).toBe(1);
      expect(enviosFake[0].subscription.endpoint).toBe(endpointForn);
      expect(String(enviosFake[0].payload.tipo).startsWith(TipoNotificacao.MENSAGEM_RECEBIDA)).toBe(true);
    });
  });

  describe('4. Resposta 410 do serviço de push remove a inscrição', () => {
    it('remove automaticamente a inscrição do banco quando envio falhar com HTTP 410', async () => {
      const endpointExpirado = 'https://push.example.com/endpoint-expirado-410';
      await prisma.inscricaoPush.create({
        data: {
          usuarioId: orgUsuarioId,
          endpoint: endpointExpirado,
          p256dh: 'p256-exp',
          auth: 'auth-exp',
        },
      });

      // Simula resposta 410 Gone do serviço Web Push (ex.: browser desinstalado)
      spyEnviarNotificacao.mockRejectedValue({
        statusCode: 410,
        message: 'Push subscription has expired or unsubscribed',
      });

      // Dispara notificação que tenta enviar push
      await notificacoesService.notificar({
        usuarioId: orgUsuarioId,
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
        titulo: 'Teste 410',
        mensagem: 'Tentando enviar push para inscrição extinta',
        link: '/propostas',
      });

      // Inscrição deve ter sido excluída do banco
      const inscricaoNoBanco = await prisma.inscricaoPush.findUnique({
        where: { endpoint: endpointExpirado },
      });
      expect(inscricaoNoBanco).toBeNull();
    });
  });

  describe('5. Lembretes por cron e Idempotência (não duplica)', () => {
    const agoraRef = new Date('2026-11-10T12:00:00Z');

    it('lembrete de evento em 7 dias não deve duplicar em execuções repetidas', async () => {
      // Evento exatamente em 7 dias
      const data7Dias = new Date(agoraRef.getTime() + 7 * 24 * 60 * 60 * 1000);
      const ev7d = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Casamento 7 Dias',
          data: data7Dias,
          status: StatusEvento.ATIVO,
        },
      });

      // 1ª execução
      const count1 = await lembretesCronService.lembreteEvento7Dias(agoraRef);
      expect(count1).toBe(1);

      const notifs1 = await prisma.notificacao.findMany({
        where: {
          usuarioId: orgUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          link: `/eventos/${ev7d.id}`,
        },
      });
      expect(notifs1.length).toBe(1);

      // 2ª execução no mesmo dia (ou cron subsequente)
      const count2 = await lembretesCronService.lembreteEvento7Dias(agoraRef);
      expect(count2).toBe(0);

      const notifs2 = await prisma.notificacao.findMany({
        where: {
          usuarioId: orgUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          link: `/eventos/${ev7d.id}`,
        },
      });
      expect(notifs2.length).toBe(1); // Não duplicou!
    });

    it('lembrete de evento em 1 dia (amanhã) não deve duplicar', async () => {
      const data1Dia = new Date(agoraRef.getTime() + 1 * 24 * 60 * 60 * 1000);
      const ev1d = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Show Amanhã',
          data: data1Dia,
          status: StatusEvento.ATIVO,
        },
      });

      const count1 = await lembretesCronService.lembreteEvento1Dia(agoraRef);
      expect(count1).toBe(1);

      const count2 = await lembretesCronService.lembreteEvento1Dia(agoraRef);
      expect(count2).toBe(0);

      const totalNotifs = await prisma.notificacao.count({
        where: {
          usuarioId: orgUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          link: `/eventos/${ev1d.id}`,
        },
      });
      expect(totalNotifs).toBe(1);
    });

    it('lembrete de saldo vencendo em 3 dias não deve duplicar', async () => {
      // Proposta e contratação ativa com saldo a vencer em 3 dias
      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId,
          valor: 2000,
          valorSinal: 800,
          saldoRestante: 1200,
          descricao: 'Serviço Buffet',
          validaAte: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        },
      });

      const saldoVenceEm3Dias = new Date(agoraRef.getTime() + 3 * 24 * 60 * 60 * 1000);
      const contratacao = await prisma.contratacao.create({
        data: {
          propostaId: proposta.id,
          eventoId,
          perfilFornecedorId: perfilFornId,
          valor: 2000,
          valorSinal: 800,
          saldoRestante: 1200,
          status: StatusContratacao.ATIVA,
          saldoVenceEm: saldoVenceEm3Dias,
        },
      });

      const count1 = await lembretesCronService.lembreteSaldo3Dias(agoraRef);
      expect(count1).toBe(1);

      const count2 = await lembretesCronService.lembreteSaldo3Dias(agoraRef);
      expect(count2).toBe(0);

      const totalNotifs = await prisma.notificacao.count({
        where: {
          usuarioId: orgUsuarioId,
          tipo: TipoNotificacao.SALDO_A_VENCER,
          link: `/organizador/contratacoes/${contratacao.id}`,
        },
      });
      expect(totalNotifs).toBe(1);
    });

    it('lembrete de avaliação pós-evento não deve duplicar para organizador e fornecedor', async () => {
      // Evento realizado no passado
      const eventoPassado = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Evento Encerrado Ontem',
          data: new Date(agoraRef.getTime() - 2 * 24 * 60 * 60 * 1000),
          status: StatusEvento.ATIVO,
        },
      });

      const solPassada = await prisma.solicitacao.create({
        data: {
          eventoId: eventoPassado.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Serviço realizado',
        },
      });

      const propPassada = await prisma.proposta.create({
        data: {
          solicitacaoId: solPassada.id,
          valor: 1000,
          descricao: 'Decoração',
          validaAte: new Date(),
        },
      });

      const contPassada = await prisma.contratacao.create({
        data: {
          propostaId: propPassada.id,
          eventoId: eventoPassado.id,
          perfilFornecedorId: perfilFornId,
          valor: 1000,
          status: StatusContratacao.ATIVA,
        },
      });

      // 1ª execução: lembra organizador e fornecedor (2 envios)
      const count1 = await lembretesCronService.lembreteAvaliarAposEvento(agoraRef);
      expect(count1).toBe(2);

      // Notificação gerada para o organizador
      const notifOrg = await prisma.notificacao.findFirst({
        where: {
          usuarioId: orgUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
          link: `/organizador/contratacoes/${contPassada.id}`,
        },
      });
      expect(notifOrg).toBeDefined();

      // Notificação gerada para o fornecedor
      const notifForn = await prisma.notificacao.findFirst({
        where: {
          usuarioId: fornUsuarioId,
          tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
          link: `/fornecedor/contratacoes/${contPassada.id}`,
        },
      });
      expect(notifForn).toBeDefined();

      // 2ª execução: não envia nada (idempotente)
      const count2 = await lembretesCronService.lembreteAvaliarAposEvento(agoraRef);
      expect(count2).toBe(0);
    });
  });
});
