import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { MODELOS_VALIDOS } from '../../src/modules/emails/service/emails.service';

describe('GET /dev/emails/:modelo (Integração HTTP)', () => {
  let app: INestApplication;
  const envOriginal = process.env.NODE_ENV;

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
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
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    process.env.NODE_ENV = envOriginal;
    await app?.close();
  });

  it('GET /dev/emails retorna HTML com índice de todos os modelos', async () => {
    const res = await request(app.getHttpServer())
      .get('/dev/emails')
      .expect(200);

    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('Pré-visualização de E-mails — Combina');
    for (const modelo of MODELOS_VALIDOS) {
      expect(res.text).toContain(`/dev/emails/${modelo}`);
    }
  });

  for (const modelo of MODELOS_VALIDOS) {
    it(`GET /dev/emails/${modelo} renderiza com sucesso o modelo HTML`, async () => {
      const res = await request(app.getHttpServer())
        .get(`/dev/emails/${modelo}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/html');
      expect(res.text).toContain('<!DOCTYPE html');
      expect(res.text).toContain('combina');
      expect(res.text).toContain('#d9381e');
      expect(res.text).toContain('/conta/notificacoes');
    });
  }

  it('GET /dev/emails/modelo-inexistente retorna 404', async () => {
    await request(app.getHttpServer())
      .get('/dev/emails/modelo-inexistente')
      .expect(404);
  });
});
