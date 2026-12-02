import { Test } from '@nestjs/testing';
import request from 'supertest';
import { validarEnv } from '../../src/config/env.validation';
import { interpretarTrustProxy } from '../../src/config/trust-proxy';
import { HealthController, VivoController } from '../../src/health.controller';
import { ChatIoAdapter, normalizarOrigensPermitidas } from '../../src/modules/chat/gateway/socket-io.adapter';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const BASE_ENV = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'segredo' };

describe('HealthController (/health e /saude)', () => {
  it('responde ok em /health e /saude validando o banco', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    const modulo = await Test.createTestingModule({
      controllers: [HealthController, VivoController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
    }).compile();

    const app = modulo.createNestApplication();
    await app.init();
    try {
      await request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });
      await request(app.getHttpServer()).get('/saude').expect(200).expect({ status: 'ok' });
      expect(queryRaw).toHaveBeenCalledTimes(2);
      // /vivo é o alvo do keep-alive: responde sem tocar no banco, para o Neon poder suspender.
      await request(app.getHttpServer()).get('/vivo').expect(200).expect({ status: 'ok' });
      expect(queryRaw).toHaveBeenCalledTimes(2);
    } finally {
      await app.close();
    }
  });
});

describe('TRUST_PROXY para Cloud Run e Render', () => {
  it('interpreta "cloudrun" e "render" como 1 salto confiável', () => {
    expect(interpretarTrustProxy('cloudrun')).toBe(1);
    expect(interpretarTrustProxy('  CloudRun  ')).toBe(1);
    expect(interpretarTrustProxy('render')).toBe(1);
    expect(interpretarTrustProxy('  Render  ')).toBe(1);
  });
});

describe('CORS e origem do WebSocket (Firebase + Cloud Run)', () => {
  it('normaliza origens únicas removendo barras finais', () => {
    expect(
      normalizarOrigensPermitidas(
        'https://combina--proj.us-central1.hosted.app/',
        'https://proj.web.app/, https://proj.firebaseapp.com, https://combina--proj.us-central1.hosted.app',
      ),
    ).toEqual([
      'https://combina--proj.us-central1.hosted.app',
      'https://proj.web.app',
      'https://proj.firebaseapp.com',
    ]);
  });

  it('ChatIoAdapter valida lista de origens permitidas', () => {
    const adapter = new ChatIoAdapter({} as never, [
      'https://combina--proj.us-central1.hosted.app/',
      'https://proj.web.app',
    ]);
    expect(adapter.origemPermitida(undefined)).toBe(true);
    expect(adapter.origemPermitida('https://combina--proj.us-central1.hosted.app')).toBe(true);
    expect(adapter.origemPermitida('https://proj.web.app')).toBe(true);
    expect(adapter.origemPermitida('https://invasor.exemplo.com')).toBe(false);
  });
});

describe('validarEnv: armazenamento e DEMO_HABILITADA', () => {
  const S3_ENV = {
    ARMAZENAMENTO: 's3',
    S3_ENDPOINT: 'https://proj.storage.supabase.co/storage/v1/s3',
    S3_REGIAO: 'sa-east-1',
    S3_BUCKET: 'combina-uploads',
    S3_ACCESS_KEY_ID: 'chave',
    S3_SECRET_ACCESS_KEY: 'segredo',
    S3_FORCE_PATH_STYLE: 'true',
  };

  it('aceita local (padrão), gcs com GCS_BUCKET e s3 com variáveis obrigatórias', () => {
    expect(() => validarEnv(BASE_ENV)).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'local' })).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'gcs', GCS_BUCKET: 'combina-uploads' })).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, ...S3_ENV })).not.toThrow();
  });

  it('recusa armazenamento inválido, gcs sem bucket ou s3 com variáveis ausentes/inválidas', () => {
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'desconhecido' })).toThrow('ARMAZENAMENTO inválido');
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'gcs' })).toThrow('GCS_BUCKET');
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 's3' })).toThrow('ARMAZENAMENTO=s3 exige');
    expect(() => validarEnv({ ...BASE_ENV, ...S3_ENV, S3_BUCKET: '' })).toThrow('S3_BUCKET');
    expect(() => validarEnv({ ...BASE_ENV, ...S3_ENV, S3_ENDPOINT: 'nao-e-url' })).toThrow('S3_ENDPOINT');
    expect(() => validarEnv({ ...BASE_ENV, ...S3_ENV, S3_FORCE_PATH_STYLE: 'talvez' })).toThrow('S3_FORCE_PATH_STYLE');
  });

  it('aceita DEMO_HABILITADA=0 e avisa em produção se DEMO_HABILITADA=1', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(() => validarEnv({ ...BASE_ENV, NODE_ENV: 'production', DEMO_HABILITADA: '0' })).not.toThrow();
      expect(() => validarEnv({ ...BASE_ENV, NODE_ENV: 'production', DEMO_HABILITADA: '1' })).not.toThrow();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('DEMO_HABILITADA=1'));
    } finally {
      warn.mockRestore();
    }
  });
});
