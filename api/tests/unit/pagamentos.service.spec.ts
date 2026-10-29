import { ConfigService } from '@nestjs/config';
import { validarEnv } from '../../src/config/env.validation';
import { PagamentosRepository } from '../../src/modules/pagamentos/repository/pagamentos.repository';
import { PagamentosService } from '../../src/modules/pagamentos/service/pagamentos.service';

describe('PagamentosService e validação de modo', () => {
  let pagamentosRepo: jest.Mocked<PagamentosRepository>;

  beforeEach(() => {
    pagamentosRepo = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listarPorContratacao: jest.fn(),
    } as unknown as jest.Mocked<PagamentosRepository>;
  });

  it('deve inicializar com sucesso quando PAGAMENTO_MODO for simulado', () => {
    const config = {
      get: jest.fn().mockReturnValue('simulado'),
    } as unknown as ConfigService;

    const service = new PagamentosService(config, pagamentosRepo);
    expect(service).toBeDefined();
  });

  it('deve falhar na inicialização com mensagem clara quando PAGAMENTO_MODO não for simulado', () => {
    const config = {
      get: jest.fn().mockReturnValue('stripe_real'),
    } as unknown as ConfigService;

    expect(() => new PagamentosService(config, pagamentosRepo)).toThrow(
      "PAGAMENTO_MODO inválido: stripe_real. Apenas o modo 'simulado' é suportado.",
    );
  });

  it('validarEnv deve lançar erro se PAGAMENTO_MODO for diferente de simulado', () => {
    expect(() =>
      validarEnv({
        DATABASE_URL: 'postgres://...',
        JWT_SECRET: 'secret',
        PAGAMENTO_MODO: 'gateway_externo',
      }),
    ).toThrow("PAGAMENTO_MODO inválido: gateway_externo. Apenas o modo 'simulado' é suportado.");
  });
});
