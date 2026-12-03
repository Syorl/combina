import { Body, Controller, Get, HttpCode, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { limiteAuthPorIp, limiteGlobal, validarLimitesTurma } from '../../src/config/throttle';
import { CABECALHO_INTERNO, ThrottlerTurmaGuard, chaveDaConta, ehPedidoInterno } from '../../src/shared/guards/throttler-turma.guard';

@Controller()
class FakeController {
  @Post('auth/login')
  @HttpCode(200)
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  login(@Body() _: unknown) {
    return { ok: true };
  }

  @Get('conversas')
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  conversas() {
    return { ok: true };
  }

  @Get('eventos')
  eventos() {
    return { ok: true };
  }

  @Get('publico/x')
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  publico() {
    return { ok: true };
  }
}

describe('ThrottlerTurmaGuard', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.INTERNO_SEGREDO = 'segredo-interno-de-teste';
    process.env.THROTTLE_AUTH_IP_LIMITE = '100';
    process.env.THROTTLE_INTERNO_FATOR = '10';
    process.env.THROTTLE_GLOBAL_LIMITE = '3';
    process.env.THROTTLE_USUARIO_FATOR = '4';
    const modulo = await Test.createTestingModule({
      imports: [
        JwtModule.register({ global: true, secret: 'segredo-jwt-de-teste' }),
        ThrottlerModule.forRoot([
          { name: 'default', ttl: 60_000, limit: () => limiteGlobal() },
          { name: 'auth-ip', ttl: 60_000, limit: () => limiteAuthPorIp(), skipIf: ThrottlerTurmaGuard.pularAuthIp },
        ]),
      ],
      controllers: [FakeController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerTurmaGuard }],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.INTERNO_SEGREDO;
    delete process.env.THROTTLE_AUTH_IP_LIMITE;
    delete process.env.THROTTLE_INTERNO_FATOR;
    delete process.env.THROTTLE_GLOBAL_LIMITE;
    delete process.env.THROTTLE_USUARIO_FATOR;
  });

  const login = (email: string) => request(app.getHttpServer()).post('/auth/login').send({ email, senha: 'x' });

  it('mesmo IP, e-mails diferentes: passam (a turma na mesma rede não se bloqueia)', async () => {
    for (let i = 0; i < 4; i++) expect((await login(`aluno${i}@turma.com`)).status).toBe(200);
  });

  it('mesmo e-mail (com maiúsculas e espaços) é limitado', async () => {
    expect((await login('alvo@turma.com')).status).toBe(200);
    expect((await login(' ALVO@turma.com ')).status).toBe(200);
    expect((await login('alvo@Turma.com')).status).toBe(429);
  });

  it('teto por IP nas rotas de auth contém varredura de e-mails', async () => {
    process.env.THROTTLE_AUTH_IP_LIMITE = '3'; // este IP já fez mais de 3 pedidos de auth no último minuto
    expect((await login('varredura@turma.com')).status).toBe(429);
  });

  it('logado: cada pessoa tem o próprio limite mesmo no mesmo IP; token falso cai no IP', async () => {
    const jwt = app.get(JwtService);
    const tokenDe = (id: string) => jwt.sign({ sub: id });
    const ver = (token: string) => request(app.getHttpServer()).get('/conversas').set('Authorization', `Bearer ${token}`);
    for (const id of ['u1', 'u2', 'u3']) {
      expect((await ver(tokenDe(id))).status).toBe(200);
      expect((await ver(tokenDe(id))).status).toBe(200);
      expect((await ver(tokenDe(id))).status).toBe(429);
    }
    // Tokens inventados não ganham balde novo: dividem o do IP (limite 2).
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await ver(`falso${i}`)).status);
    expect(statuses).toEqual([200, 200, 429, 429]);
  });

  it('logado, em rota sem limite próprio: limite global x fator (navegar rápido não derruba a sessão); visitante não', async () => {
    const token = app.get(JwtService).sign({ sub: 'navegador-rapido' });
    const ver = () => request(app.getHttpServer()).get('/eventos').set('Authorization', `Bearer ${token}`);
    for (let i = 0; i < 12; i++) expect((await ver()).status).toBe(200); // 3 x 4
    expect((await ver()).status).toBe(429);
    // Sem login (balde do IP), vale o limite global puro.
    const anon = () => request(app.getHttpServer()).get('/eventos').set('X-Forwarded-For', '10.9.9.9');
    const st = [];
    for (let i = 0; i < 4; i++) st.push((await anon()).status);
    expect(st.filter((x) => x === 429).length).toBeGreaterThan(0);
  });

  it('pedido do servidor do front (segredo) tem o limite da rota multiplicado; sem o segredo, não', async () => {
    const http = () => request(app.getHttpServer()).get('/publico/x');
    const interno = () => http().set(CABECALHO_INTERNO, 'segredo-interno-de-teste');
    for (let i = 0; i < 20; i++) expect((await interno()).status).toBe(200);
    expect((await interno()).status).toBe(429);
    expect((await http().set(CABECALHO_INTERNO, 'errado')).status).toBe(200);
    expect((await http().set(CABECALHO_INTERNO, 'errado')).status).toBe(200);
    expect((await http().set(CABECALHO_INTERNO, 'errado')).status).toBe(429);
  });
});

describe('chaveDaConta / ehPedidoInterno / validação', () => {
  it('a chave não contém o e-mail e normaliza caixa e espaços', () => {
    const a = chaveDaConta({ ip: '1.1.1.1', body: { email: ' Ana@X.com ' }, headers: {} });
    const b = chaveDaConta({ ip: '1.1.1.1', body: { email: 'ana@x.com' }, headers: {} });
    expect(a).toBe(b);
    expect(a).not.toContain('ana');
    expect(chaveDaConta({ ip: '1.1.1.1', body: { email: 'bia@x.com' }, headers: {} })).not.toBe(a);
  });

  it('sem segredo configurado, o cabeçalho interno nunca vale', () => {
    expect(ehPedidoInterno({ headers: { [CABECALHO_INTERNO]: 'qualquer' } }, '')).toBe(false);
    expect(ehPedidoInterno({ headers: { [CABECALHO_INTERNO]: 'abc' } }, 'abc')).toBe(true);
  });

  it('contexto sem cabeçalhos (WebSocket do chat) não quebra', () => {
    expect(ehPedidoInterno({} as never, 'abc')).toBe(false);
    expect(ehPedidoInterno(undefined, 'abc')).toBe(false);
  });

  it('valida os limites na inicialização', () => {
    expect(() => validarLimitesTurma({ THROTTLE_GLOBAL_LIMITE: '2000' })).not.toThrow();
    expect(() => validarLimitesTurma({ THROTTLE_GLOBAL_LIMITE: 'abc' })).toThrow(/THROTTLE_GLOBAL_LIMITE/);
    expect(() => validarLimitesTurma({ THROTTLE_AUTH_IP_LIMITE: '0' })).toThrow(/THROTTLE_AUTH_IP_LIMITE/);
    expect(() => validarLimitesTurma({ INTERNO_SEGREDO: 'curto' })).toThrow(/INTERNO_SEGREDO/);
  });
});
