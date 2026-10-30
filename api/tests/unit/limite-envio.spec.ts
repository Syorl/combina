import { LimiteEnvio } from '../../src/modules/chat/service/limite-envio';
import { PresencaService } from '../../src/modules/chat/service/presenca.service';

describe('LimiteEnvio', () => {
  it('bloqueia o envio acima do limite dentro da janela', () => {
    const limite = new LimiteEnvio(3, 1000);
    expect([1, 2, 3, 4].map((i) => limite.permitir('u1', i))).toEqual([true, true, true, false]);
  });

  it('libera de novo depois da janela e não mistura usuários', () => {
    const limite = new LimiteEnvio(1, 1000);
    expect(limite.permitir('u1', 0)).toBe(true);
    expect(limite.permitir('u1', 500)).toBe(false);
    expect(limite.permitir('u2', 500)).toBe(true);
    expect(limite.permitir('u1', 1500)).toBe(true);
  });
});

describe('PresencaService', () => {
  it('conta conexões por usuário e sala', () => {
    const p = new PresencaService();
    p.entrar('s1', 'u1');
    p.entrar('s1', 'u1');
    expect(p.estaConectado('s1', 'u1')).toBe(true);
    p.sair('s1', 'u1');
    expect(p.estaConectado('s1', 'u1')).toBe(true);
    p.sair('s1', 'u1');
    expect(p.estaConectado('s1', 'u1')).toBe(false);
    expect(p.estaConectado('s2', 'u1')).toBe(false);
  });
});
