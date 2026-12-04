import { ArmazenamentoService } from '../../src/modules/portfolio/service/armazenamento.service';

describe('ArmazenamentoService.nomeValido (portfólio)', () => {
  const servico = new ArmazenamentoService({} as never);

  it('aceita UUID.webp e as fotos da carga de demonstração', () => {
    expect(servico.nomeValido('0b05e534-78ae-41ca-a998-d57ae2acbee0.webp')).toBe(true);
    expect(servico.nomeValido('demo_foto_1_1.webp')).toBe(true);
    expect(servico.nomeValido('demo_foto_17_3_thumb.webp')).toBe(true);
  });

  it('recusa qualquer outro nome, inclusive tentativas de caminho', () => {
    for (const nome of [
      '../demo_foto_1_1.webp',
      'demo_foto_1_1.webp/../../etc/passwd',
      'demo_foto_1_1.webp.png',
      'demo_foto_1_1.png',
      'demo_foto_a_1.webp',
      'demo_foto_1_12.webp',
      'outra_foto_1_1.webp',
      'demo_foto_1_1_thumb.webp\n',
    ]) {
      expect(servico.nomeValido(nome)).toBe(false);
    }
  });
});
