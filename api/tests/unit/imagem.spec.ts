import sharp from 'sharp';
import { detectarTipo, processarImagem } from '../../src/modules/portfolio/service/imagem';
import { ArmazenamentoService } from '../../src/modules/portfolio/service/armazenamento.service';

const imagem = (largura: number, altura: number, formato: 'jpeg' | 'png' | 'webp' = 'jpeg') =>
  sharp({ create: { width: largura, height: altura, channels: 3, background: { r: 217, g: 56, b: 30 } } })[formato]().toBuffer();

describe('detectarTipo (pelo conteúdo)', () => {
  it('reconhece JPG, PNG e WebP reais, qualquer que seja a extensão', async () => {
    expect(detectarTipo(await imagem(10, 10, 'jpeg'))).toBe('jpeg');
    expect(detectarTipo(await imagem(10, 10, 'png'))).toBe('png');
    expect(detectarTipo(await imagem(10, 10, 'webp'))).toBe('webp');
  });

  it('recusa texto, SVG, GIF, HTML e arquivos vazios ou curtos', () => {
    for (const falso of ['isto não é uma imagem', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'GIF89a....', '<!doctype html>', '', 'ab']) {
      expect(detectarTipo(Buffer.from(falso))).toBeNull();
    }
  });
});

describe('processarImagem', () => {
  it('reduz para no máximo 1920×1080, converte para WebP e gera miniatura de 400 px', async () => {
    const r = await processarImagem(await imagem(4000, 3000));
    expect(r.largura).toBeLessThanOrEqual(1920);
    expect(r.altura).toBeLessThanOrEqual(1080);
    expect(r.largura / r.altura).toBeCloseTo(4 / 3, 1);
    expect((await sharp(r.principal).metadata()).format).toBe('webp');
    const mini = await sharp(r.miniatura).metadata();
    expect(mini.format).toBe('webp');
    expect(Math.max(mini.width ?? 0, mini.height ?? 0)).toBeLessThanOrEqual(400);
  });

  it('não amplia imagens pequenas', async () => {
    const r = await processarImagem(await imagem(300, 200, 'png'));
    expect([r.largura, r.altura]).toEqual([300, 200]);
  });

  it('remove EXIF e GPS e aplica a orientação', async () => {
    const comExif = await sharp({ create: { width: 200, height: 100, channels: 3, background: '#fff' } })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'segredo-do-autor', Make: 'CameraSecreta' }, IFD3: { GPSLatitudeRef: 'S' } })
      .toBuffer();
    expect((await sharp(comExif).metadata()).exif).toBeDefined();
    const r = await processarImagem(comExif);
    const meta = await sharp(r.principal).metadata();
    expect(meta.exif).toBeUndefined();
    expect(r.principal.toString('latin1')).not.toContain('segredo-do-autor');
    expect(r.principal.toString('latin1')).not.toContain('CameraSecreta');
  });

  it('falha em imagem corrompida (cabeçalho válido, conteúdo quebrado)', async () => {
    const quebrada = Buffer.concat([(await imagem(50, 50)).subarray(0, 120), Buffer.alloc(40, 1)]);
    await expect(processarImagem(quebrada)).rejects.toThrow();
  });
});

describe('ArmazenamentoService: nomes e caminhos', () => {
  const a = new ArmazenamentoService();

  it('só aceita UUID.webp', () => {
    expect(a.nomeValido(a.novoNome())).toBe(true);
    for (const ruim of ['../etc/passwd', '..%2f..%2fx.webp', 'foto.jpg', 'foto.webp', '123e4567-e89b-12d3-a456-426614174000.webp/../x', '123e4567-e89b-12d3-a456-426614174000.svg', '/123e4567-e89b-12d3-a456-426614174000.webp', '']) {
      expect(a.nomeValido(ruim)).toBe(false);
    }
  });

  it('recusa abrir ou apagar nome inválido sem tocar no disco', async () => {
    expect(await a.abrir('../../package.json')).toBeNull();
    await expect(a.gravar('../x.webp', Buffer.from('x'))).rejects.toThrow('Nome de arquivo inválido');
  });
});
