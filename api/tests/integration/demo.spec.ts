import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Demo em 1 clique e Modo Apresentação (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.DEMO_HABILITADA = '1';
    process.env.NODE_ENV = 'test';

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

    prisma = app.get(PrismaService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Segurança e Resposta 404 fora do ambiente permitido', () => {
    it('deve responder 404 se DEMO_HABILITADA for 0', async () => {
      process.env.DEMO_HABILITADA = '0';

      const res = await request(app.getHttpServer()).get('/dev/demo/status');
      expect(res.status).toBe(404);

      process.env.DEMO_HABILITADA = '1';
    });

    it('deve responder 404 se NODE_ENV for production', async () => {
      process.env.NODE_ENV = 'production';

      const res = await request(app.getHttpServer()).get('/dev/demo/status');
      expect(res.status).toBe(404);

      process.env.NODE_ENV = 'test';
    });

    it('deve responder 200 com lista de contas quando habilitado', async () => {
      const res = await request(app.getHttpServer()).get('/dev/demo/status');
      expect(res.status).toBe(200);
      expect(res.body.habilitado).toBe(true);
      expect(res.body.contas).toHaveLength(3);
    });
  });

  describe('2. POST /dev/demo/cenario — Montagem Idempotente do Cenário', () => {
    it('monta o cenário com evento de aniversário, propostas, grupo com 3 votos, fila e admin', async () => {
      const res1 = await request(app.getHttpServer())
        .post('/dev/demo/cenario')
        .send();

      expect(res1.status).toBe(200);
      expect(res1.body.ok).toBe(true);
      expect(res1.body.cenario.propostasCompararQtd).toBe(3);
      expect(res1.body.cenario.eventoId).toBeDefined();

      // Confere que o evento existe no banco
      const evento = await prisma.evento.findUnique({
        where: { id: res1.body.cenario.eventoId },
        include: {
          tarefas: true,
          itensCronograma: true,
        },
      });
      expect(evento).toBeDefined();
      expect(evento?.nome).toContain('Aniversário');
      expect(evento?.tarefas.length).toBeGreaterThanOrEqual(3);
      expect(evento?.itensCronograma.length).toBeGreaterThanOrEqual(3);

      // Confere grupo da galera com 3 votos
      const grupo = await prisma.grupoAgora.findUnique({
        where: { id: res1.body.cenario.grupoAgoraId },
        include: {
          opcoes: true,
          participantes: true,
        },
      });
      expect(grupo).toBeDefined();
      expect(grupo?.opcoes.length).toBe(3);
      expect(grupo?.participantes.length).toBe(3);

      // 2ª execução imediata para certificar a idempotência completa
      const res2 = await request(app.getHttpServer())
        .post('/dev/demo/cenario')
        .send();
      expect(res2.status).toBe(200);
      expect(res2.body.ok).toBe(true);
    });
  });

  describe('3. POST /dev/demo/token e POST /dev/demo/login — Login em 1 clique', () => {
    it('gera token de 60s para organizador e faz login autenticado com uso único', async () => {
      // 1. Solicita token
      const resToken = await request(app.getHttpServer())
        .post('/dev/demo/token')
        .send({ papel: 'organizador' });

      expect(resToken.status).toBe(200);
      expect(resToken.body.token).toBeDefined();
      expect(resToken.body.expiraEmSegundos).toBe(60);
      expect(resToken.body.usuario.email).toBe('marina.alves@exemplo.combina.dev');

      const tokenGerado = resToken.body.token;

      // 2. Faz login com o token de uso único
      const resLogin = await request(app.getHttpServer())
        .post('/dev/demo/login')
        .send({ token: tokenGerado });

      expect(resLogin.status).toBe(200);
      expect(resLogin.body.accessToken).toBeDefined();
      expect(resLogin.body.usuario.perfil).toBe('ORGANIZADOR');

      const jwtOrganizador = resLogin.body.accessToken;

      // 3. Prova que o JWT funciona acessando rota autenticada
      const resAuth = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${jwtOrganizador}`);

      expect(resAuth.status).toBe(200);
      expect(resAuth.body.email).toBe('marina.alves@exemplo.combina.dev');

      // 4. Garante uso único: reutilizar o mesmo token falha com 401
      const resReuso = await request(app.getHttpServer())
        .post('/dev/demo/login')
        .send({ token: tokenGerado });

      expect(resReuso.status).toBe(401);
    });

    it('gera token e autentica com sucesso como administrador', async () => {
      const resToken = await request(app.getHttpServer())
        .post('/dev/demo/token')
        .send({ papel: 'admin' });

      expect(resToken.status).toBe(200);
      expect(resToken.body.usuario.email).toBe('admin@exemplo.combina.dev');

      const resLogin = await request(app.getHttpServer())
        .post('/dev/demo/login')
        .send({ token: resToken.body.token });

      expect(resLogin.status).toBe(200);
      expect(resLogin.body.usuario.perfil).toBe('ADMIN');

      // Admin acessa rota administrativa
      const resAdmin = await request(app.getHttpServer())
        .get('/admin/atencao')
        .set('Authorization', `Bearer ${resLogin.body.accessToken}`);

      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.itens).toBeDefined();
      expect(resAdmin.body.itens.length).toBeGreaterThanOrEqual(1);
    });

    it('rejeita com 403 Forbidden geração de token para conta arbitrária', async () => {
      const resToken = await request(app.getHttpServer())
        .post('/dev/demo/token')
        .send({ email: 'invasor@externo.com' });

      expect(resToken.status).toBe(403);
    });
  });
});
