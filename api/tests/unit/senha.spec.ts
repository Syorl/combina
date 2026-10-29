import { gerarHashSenha, verificarSenha } from '../../src/shared/utils/senha';

describe('senha', () => {
  it('aceita a senha correta e recusa outra', async () => {
    const hash = await gerarHashSenha('segredo-forte');

    expect(await verificarSenha('segredo-forte', hash)).toBe(true);
    expect(await verificarSenha('segredo-errado', hash)).toBe(false);
  });

  it('gera hashes diferentes para a mesma senha', async () => {
    expect(await gerarHashSenha('mesma-senha')).not.toEqual(await gerarHashSenha('mesma-senha'));
  });

  it('recusa hash em formato desconhecido', async () => {
    expect(await verificarSenha('qualquer', 'bcrypt$abc$def')).toBe(false);
  });
});
