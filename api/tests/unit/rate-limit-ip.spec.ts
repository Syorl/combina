import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { interpretarTrustProxy } from '../../src/config/trust-proxy';

@Controller()
class RotaController {
  @Get('limitada')
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  limitada(): { ok: boolean } {
    return { ok: true };
  }
}

async function criarApp(trustProxy: string | undefined): Promise<INestApplication> {
  const modulo = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
    controllers: [RotaController],
    providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
  }).compile();
  const app = modulo.createNestApplication<NestExpressApplication>();
  app.set('trust proxy', interpretarTrustProxy(trustProxy));
  await app.init();
  return app;
}

const chamar = (app: INestApplication, ip?: string) => {
  const req = request(app.getHttpServer()).get('/limitada');
  return ip ? req.set('X-Forwarded-For', ip) : req;
};

describe('Rate limit por IP real', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  it('via proxy confiável, IPs diferentes não compartilham o limite', async () => {
    // O supertest conecta de loopback: aqui ele faz o papel do front confiável.
    app = await criarApp('loopback');
    await chamar(app, '203.0.113.1').expect(200);
    await chamar(app, '203.0.113.1').expect(200);
    await chamar(app, '203.0.113.1').expect(429);
    await chamar(app, '203.0.113.2').expect(200);
  });

  it('sem proxy confiável, X-Forwarded-For forjado é ignorado', async () => {
    app = await criarApp(undefined);
    await chamar(app, '203.0.113.1').expect(200);
    await chamar(app, '203.0.113.2').expect(200);
    // Trocar o header não escapa do limite: conta pelo IP de origem.
    await chamar(app, '203.0.113.3').expect(429);
  });

  it('proxy confiável é só o configurado: outro endereço de origem não é acreditado', async () => {
    app = await criarApp('203.0.113.250');
    await chamar(app, '198.51.100.1').expect(200);
    await chamar(app, '198.51.100.2').expect(200);
    await chamar(app, '198.51.100.3').expect(429);
  });
});

describe('interpretarTrustProxy', () => {
  it('fica desligado por padrão', () => {
    expect(interpretarTrustProxy(undefined)).toBe(false);
    expect(interpretarTrustProxy('')).toBe(false);
    expect(interpretarTrustProxy('false')).toBe(false);
  });

  it('aceita IPs e sub-redes específicos', () => {
    expect(interpretarTrustProxy('172.29.77.10')).toBe('172.29.77.10');
    expect(interpretarTrustProxy('10.0.0.0/8, 172.29.77.10')).toBe('10.0.0.0/8,172.29.77.10');
  });

  it.each(['true', '*', '1', '0.0.0.0/0', '::/0', '10.0.0.1,true'])('recusa confiança genérica (%s)', (valor) => {
    expect(() => interpretarTrustProxy(valor)).toThrow('TRUST_PROXY');
  });
});
