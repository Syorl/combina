import { ModoDemoService } from '../../src/modules/agora/service/modo-demo.service';

describe('ModoDemoService: regra de nunca ligar em produção', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  function iniciar(env: Record<string, string>): ModoDemoService {
    Object.assign(process.env, env);
    const s = new ModoDemoService({} as never);
    jest.spyOn(s as never, 'iniciarLoop').mockImplementation(() => undefined as never);
    s.onModuleInit();
    return s;
  }

  it('em produção, AGORA_DEMO=1 sozinho é ignorado', () => {
    expect(iniciar({ NODE_ENV: 'production', AGORA_DEMO: '1' }).isAtivo()).toBe(false);
  });
  it('em produção, AGORA_DEMO_E2E=1 sem AGORA_DEMO também não liga', () => {
    expect(iniciar({ NODE_ENV: 'production', AGORA_DEMO: '0', AGORA_DEMO_E2E: '1' }).isAtivo()).toBe(false);
  });
  it('a stack de e2e (imagem em produção) liga com a chave dupla', () => {
    expect(iniciar({ NODE_ENV: 'production', AGORA_DEMO: '1', AGORA_DEMO_E2E: '1' }).isAtivo()).toBe(true);
  });
  it('em desenvolvimento, AGORA_DEMO=1 liga', () => {
    expect(iniciar({ NODE_ENV: 'development', AGORA_DEMO: '1' }).isAtivo()).toBe(true);
  });
});
