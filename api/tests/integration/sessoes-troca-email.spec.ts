import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PerfilUsuario } from '../../src/generated/prisma/client';
import { MailService } from '../../src/shared/mail/mail.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const SENHA = 'Senha@123456';

describe('Sessões, histórico de acessos e troca de e-mail (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const mail = { enviar: jest.fn().mockResolvedValue(undefined) };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .overrideProvider(MailService)
      .useValue(mail)
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => mail.enviar.mockClear());

  const unico = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  async function cadastrar(prefixo: string) {
    const email = `${prefixo}-${unico()}@teste.com`;
    const r = await request(app.getHttpServer()).post('/auth/cadastro').send({ nome: `Pessoa ${prefixo}`, email, senha: SENHA, perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    return { email, id: r.body.usuario.id as string, token: r.body.accessToken as string };
  }
  const login = (email: string, ua: string) => request(app.getHttpServer()).post('/auth/login').set('User-Agent', ua).send({ email, senha: SENHA });
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const UA_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Edg/126.0';
  const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

  describe('sessões', () => {
    it('lista aparelho resumido e IP mascarado, marcando a sessão atual, sem expor token', async () => {
      const u = await cadastrar('sess');
      const a = (await login(u.email, UA_EDGE)).body.accessToken as string;
      const res = await request(app.getHttpServer()).get('/conta/sessoes').set(auth(a)).expect(200);
      const atual = res.body.find((s: { atual: boolean }) => s.atual);
      expect(atual.dispositivo).toBe('Edge no Windows');
      expect(JSON.stringify(res.body)).not.toContain(a);
      for (const s of res.body) {
        expect(Object.keys(s).sort()).toEqual(['ativa', 'atual', 'criadoEm', 'dispositivo', 'id', 'ipMascarado', 'revogadaEm', 'ultimaAtividadeEm']);
        if (s.ipMascarado) expect(s.ipMascarado).toMatch(/\*/);
      }
    });

    it('encerrar uma sessão derruba o token daquele aparelho e só dele', async () => {
      const u = await cadastrar('uma');
      const a = (await login(u.email, UA_EDGE)).body.accessToken as string;
      const b = (await login(u.email, UA_IPHONE)).body.accessToken as string;
      const lista = await request(app.getHttpServer()).get('/conta/sessoes').set(auth(a)).expect(200);
      const doIphone = lista.body.find((s: { dispositivo: string }) => s.dispositivo === 'Safari no iOS');
      await request(app.getHttpServer()).delete(`/conta/sessoes/${doIphone.id}`).set(auth(a)).expect(204);
      await request(app.getHttpServer()).get('/conta').set(auth(b)).expect(401);
      await request(app.getHttpServer()).get('/conta').set(auth(a)).expect(200);
    });

    it('encerrar outras mantém só a atual', async () => {
      const u = await cadastrar('outras');
      const a = (await login(u.email, UA_EDGE)).body.accessToken as string;
      const b = (await login(u.email, UA_IPHONE)).body.accessToken as string;
      const r = await request(app.getHttpServer()).post('/conta/sessoes/encerrar-outras').set(auth(a)).expect(200);
      expect(r.body.encerradas).toBeGreaterThanOrEqual(2);
      await request(app.getHttpServer()).get('/conta').set(auth(b)).expect(401);
      await request(app.getHttpServer()).get('/conta').set(auth(a)).expect(200);
    });

    it('sessão de outro usuário → 404, e a sessão alheia continua ativa', async () => {
      const dono = await cadastrar('dono');
      const intruso = await cadastrar('intruso');
      const tokenDono = (await login(dono.email, UA_EDGE)).body.accessToken as string;
      const lista = await request(app.getHttpServer()).get('/conta/sessoes').set(auth(tokenDono)).expect(200);
      const idAlheio = lista.body[0].id as string;
      await request(app.getHttpServer()).delete(`/conta/sessoes/${idAlheio}`).set(auth(intruso.token)).expect(404);
      await request(app.getHttpServer()).get('/conta').set(auth(tokenDono)).expect(200);
      const listaIntruso = await request(app.getHttpServer()).get('/conta/sessoes').set(auth(intruso.token)).expect(200);
      expect(listaIntruso.body.map((s: { id: string }) => s.id)).not.toContain(idAlheio);
    });

    it('trocar a senha encerra as outras sessões e mantém a nova', async () => {
      const u = await cadastrar('senha');
      const a = (await login(u.email, UA_EDGE)).body.accessToken as string;
      const b = (await login(u.email, UA_IPHONE)).body.accessToken as string;
      const troca = await request(app.getHttpServer()).post('/auth/alterar-senha').set(auth(a)).send({ senhaAtual: SENHA, novaSenha: 'OutraSenha@123' }).expect(200);
      await request(app.getHttpServer()).get('/conta').set(auth(b)).expect(401);
      await request(app.getHttpServer()).get('/conta').set(auth(troca.body.accessToken)).expect(200);
      const ativas = await prisma.sessaoUsuario.count({ where: { usuarioId: u.id, revogadaEm: null } });
      expect(ativas).toBe(1);
    });

    it('histórico de acessos traz só os eventos do próprio usuário', async () => {
      const u = await cadastrar('hist');
      const outro = await cadastrar('histoutro');
      const t = (await login(u.email, UA_EDGE)).body.accessToken as string;
      await login(outro.email, UA_EDGE);
      const r = await request(app.getHttpServer()).get('/conta/acessos').set(auth(t)).expect(200);
      expect(r.body.length).toBeGreaterThan(0);
      expect(r.body.every((x: { acao: string }) => ['LOGIN_OK', 'LOGIN_FALHA', 'SENHA_ALTERADA', 'EMAIL_ALTERADO', 'SESSAO_ENCERRADA'].includes(x.acao))).toBe(true);
      const ids = new Set((await prisma.registroAuditoria.findMany({ where: { atorId: outro.id }, select: { id: true } })).map((x) => x.id));
      expect(r.body.some((x: { id: string }) => ids.has(x.id))).toBe(false);
    });
  });

  describe('troca de e-mail', () => {
    const tokenDoEmail = () => {
      const texto: string = mail.enviar.mock.calls.at(-1)?.[0]?.texto ?? '';
      return /token=([A-Za-z0-9_-]+)/.exec(texto)?.[1] as string;
    };

    it('pede senha, manda o link ao e-mail NOVO e só troca ao confirmar (o atual vale até lá)', async () => {
      const u = await cadastrar('troca');
      const novo = `novo-${unico()}@teste.com`;
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(u.token)).send({ novoEmail: novo, senha: 'senha-errada' }).expect(400);
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(u.token)).send({ novoEmail: novo, senha: SENHA }).expect(202);
      expect(mail.enviar.mock.calls[0][0].para).toBe(novo);
      expect((await prisma.usuario.findUnique({ where: { id: u.id } }))?.email).toBe(u.email);
      await login(u.email, UA_EDGE).then((r) => expect(r.status).toBe(200));

      const conf = await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(u.token)).send({ token: tokenDoEmail() }).expect(200);
      expect(conf.body.usuario.email).toBe(novo);
      expect((await prisma.usuario.findUnique({ where: { id: u.id } }))?.email).toBe(novo);
      await request(app.getHttpServer()).get('/conta').set(auth(u.token)).expect(401); // sessão antiga cai
      await request(app.getHttpServer()).get('/conta').set(auth(conf.body.accessToken)).expect(200);
      await login(u.email, UA_EDGE).then((r) => expect(r.status).toBe(401)); // e-mail antigo não entra mais
    });

    it('o link de outra pessoa não troca o e-mail da conta dela (não sequestra conta)', async () => {
      const vitima = await cadastrar('vitima');
      const atacante = await cadastrar('atacante');
      const novo = `alvo-${unico()}@teste.com`;
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(atacante.token)).send({ novoEmail: novo, senha: SENHA }).expect(202);
      const token = tokenDoEmail();
      await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(vitima.token)).send({ token }).expect(400);
      expect((await prisma.usuario.findUnique({ where: { id: vitima.id } }))?.email).toBe(vitima.email);
      await request(app.getHttpServer()).post('/auth/confirmar-email').send({ token }).expect(401);
    });

    it('e-mail que já é de outra conta responde igual e não envia nada nem troca', async () => {
      const a = await cadastrar('ja1');
      const b = await cadastrar('ja2');
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(a.token)).send({ novoEmail: b.email, senha: SENHA }).expect(202);
      expect(mail.enviar).not.toHaveBeenCalled();
      expect((await prisma.usuario.findUnique({ where: { id: a.id } }))?.email).toBe(a.email);
    });

    it('link usado uma vez não vale de novo; link inventado e expirado são recusados', async () => {
      const u = await cadastrar('uso');
      const novo = `uso-${unico()}@teste.com`;
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(u.token)).send({ novoEmail: novo, senha: SENHA }).expect(202);
      const token = tokenDoEmail();
      const conf = await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(u.token)).send({ token }).expect(200);
      await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(conf.body.accessToken)).send({ token }).expect(400);
      await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(conf.body.accessToken)).send({ token: 'x'.repeat(40) }).expect(400);

      const outro = `exp-${unico()}@teste.com`;
      await request(app.getHttpServer()).post('/auth/trocar-email').set(auth(conf.body.accessToken)).send({ novoEmail: outro, senha: SENHA }).expect(202);
      const expirado = tokenDoEmail();
      await prisma.trocaEmail.updateMany({ where: { usuarioId: u.id, usadoEm: null }, data: { expiraEm: new Date(Date.now() - 1000) } });
      await request(app.getHttpServer()).post('/auth/confirmar-email').set(auth(conf.body.accessToken)).send({ token: expirado }).expect(400);
    });
  });
});
