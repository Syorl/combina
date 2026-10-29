import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Perfis } from '../../src/shared/guards/perfis.decorator';
import { PerfisGuard } from '../../src/shared/guards/perfis.guard';

class RotaAdmin {
  @Perfis('ADMIN')
  acao() {}

  livre() {}
}

function contexto(metodo: keyof RotaAdmin, perfil?: string): ExecutionContext {
  return {
    getHandler: () => RotaAdmin.prototype[metodo],
    getClass: () => RotaAdmin,
    switchToHttp: () => ({ getRequest: () => ({ usuario: perfil ? { id: 'u1', perfil } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('PerfisGuard', () => {
  const guard = new PerfisGuard(new Reflector());

  it('libera perfil permitido', () => {
    expect(guard.canActivate(contexto('acao', 'ADMIN'))).toBe(true);
  });

  it('nega perfil não permitido com 403', () => {
    expect(() => guard.canActivate(contexto('acao', 'ORGANIZADOR'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contexto('acao', 'ORGANIZADOR'))).toThrow(
      'Acesso não permitido para este perfil',
    );
  });

  it('nega quando não há usuário na requisição', () => {
    expect(() => guard.canActivate(contexto('acao'))).toThrow(ForbiddenException);
  });

  it('libera rota sem @Perfis', () => {
    expect(guard.canActivate(contexto('livre', 'FORNECEDOR'))).toBe(true);
  });
});
