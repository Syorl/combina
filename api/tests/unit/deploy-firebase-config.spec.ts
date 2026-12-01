import { Test } from '@nestjs/testing';
import request from 'supertest';
import { validarEnv } from '../../src/config/env.validation';
import { interpretarTrustProxy } from '../../src/config/trust-proxy';
import { HealthController } from '../../src/health.controller';
import { ModoDemoService } from '../../src/modules/agora/service/modo-demo.service';
import { ChatIoAdapter, normalizarOrigensPermitidas } from '../../src/modules/chat/gateway/socket-io.adapter';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const BASE_ENV = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'segredo' };

describe('HealthController (/health e /saude)', () => {
  it('responde ok em /health e /saude validando o banco', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ '?column?': 1 }]);
    const modulo = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
    }).compile();

    const app = modulo.createNestApplication();
    await app.init();
    try {
      await request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });
      await request(app.getHttpServer()).get('/saude').expect(200).expect({ status: 'ok' });
      expect(queryRaw).toHaveBeenCalledTimes(2);
    } finally {
      await app.close();
    }
  });
});

describe('TRUST_PROXY para Cloud Run', () => {
  it('interpreta "cloudrun" como 1 salto confiável (GFE)', () => {
    expect(interpretarTrustProxy('cloudrun')).toBe(1);
    expect(interpretarTrustProxy('  CloudRun  ')).toBe(1);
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
  it('aceita local (padrão) e gcs com GCS_BUCKET', () => {
    expect(() => validarEnv(BASE_ENV)).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'local' })).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'gcs', GCS_BUCKET: 'combina-uploads' })).not.toThrow();
  });

  it('recusa armazenamento inválido ou gcs sem bucket', () => {
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 's3' })).toThrow('ARMAZENAMENTO inválido');
    expect(() => validarEnv({ ...BASE_ENV, ARMAZENAMENTO: 'gcs' })).toThrow('GCS_BUCKET');
  });

  it('valida DEMO_HABILITADA como true ou false', () => {
    expect(() => validarEnv({ ...BASE_ENV, DEMO_HABILITADA: 'false' })).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, DEMO_HABILITADA: 'true' })).not.toThrow();
    expect(() => validarEnv({ ...BASE_ENV, DEMO_HABILITADA: 'sim' })).toThrow('DEMO_HABILITADA inválido');
  });
});

describe('ModoDemoService com DEMO_HABILITADA em produção', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  function iniciar(env: Record<string, string>): ModoDemoService {
    delete process.env.AGORA_DEMO;
    delete process.env.AGORA_DEMO_E2E;
    delete process.env.DEMO_HABILITADA;
    Object.assign(process.env, env);
    const s = new ModoDemoService({} as never);
    jest.spyOn(s as never, 'iniciarLoop').mockImplementation(() => undefined as never);
    s.onModuleInit();
    return s;
  }

  it('fica desligado em produção quando só DEMO_HABILITADA=true é informado sem AGORA_DEMO=1', () => {
    expect(iniciar({ NODE_ENV: 'production', DEMO_HABILITADA: 'true' }).isAtivo()).toBe(false);
  });

  it('liga em produção quando AGORA_DEMO=1 e DEMO_HABILITADA=true são informados juntos', () => {
    expect(iniciar({ NODE_ENV: 'production', AGORA_DEMO: '1', DEMO_HABILITADA: 'true' }).isAtivo()).toBe(true);
  });
});
