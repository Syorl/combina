import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import {
  AdaptadorArmazenamentoGcs,
  AdaptadorArmazenamentoLocal,
  criarAdaptadorArmazenamento,
  interpretarModoArmazenamento,
  normalizarCaminhoRelativo,
  type ArquivoGcsMinimo,
  type ClienteGcsMinimo,
} from '../../src/shared/armazenamento';

async function lerFluxo(fluxo: Readable): Promise<Buffer> {
  const partes: Buffer[] = [];
  for await (const parte of fluxo) {
    partes.push(Buffer.isBuffer(parte) ? parte : Buffer.from(parte as string));
  }
  return Buffer.concat(partes);
}

describe('normalizarCaminhoRelativo', () => {
  it('aceita subpastas e nomes válidos', () => {
    expect(normalizarCaminhoRelativo('portfolio/12345678-1234-1234-1234-123456789abc.webp')).toBe(
      'portfolio/12345678-1234-1234-1234-123456789abc.webp',
    );
    expect(normalizarCaminhoRelativo('chat/arquivo.pdf')).toBe('chat/arquivo.pdf');
  });

  it.each([
    '',
    '   ',
    '/etc/passwd',
    '../fora.webp',
    'portfolio/../../etc/passwd',
    'portfolio\\arquivo.webp',
    'portfolio/./arquivo.webp',
    'portfolio//arquivo.webp',
    'portfolio/arquivo\0.webp',
  ])('rejeita caminho inválido ou travessia (%s)', (valor) => {
    expect(() => normalizarCaminhoRelativo(valor)).toThrow('Caminho de arquivo inválido');
  });
});

describe('AdaptadorArmazenamentoLocal', () => {
  let pastaTmp: string;
  let adaptador: AdaptadorArmazenamentoLocal;

  beforeEach(async () => {
    pastaTmp = await mkdtemp(join(tmpdir(), 'combina-armazenamento-'));
    adaptador = new AdaptadorArmazenamentoLocal(pastaTmp);
  });

  afterEach(async () => {
    await rm(pastaTmp, { recursive: true, force: true });
  });

  it('grava, abre em streaming e apaga arquivo no disco local', async () => {
    const conteudo = Buffer.from('imagem-webp-simulada');
    const chave = 'portfolio/12345678-1234-1234-1234-123456789abc.webp';

    await adaptador.gravar(chave, conteudo, { tipoConteudo: 'image/webp' });

    const aberto = await adaptador.abrir(chave);
    expect(aberto).not.toBeNull();
    expect(aberto!.tamanho).toBe(conteudo.length);
    expect(await lerFluxo(aberto!.fluxo)).toEqual(conteudo);

    await adaptador.apagar(chave);
    expect(await adaptador.abrir(chave)).toBeNull();
  });

  it('recusa sobrescrever arquivo existente quando sobrescrever não está ativo', async () => {
    const chave = 'perfil/12345678-1234-1234-1234-123456789abc.webp';
    await adaptador.gravar(chave, Buffer.from('v1'));
    await expect(adaptador.gravar(chave, Buffer.from('v2'))).rejects.toThrow();

    await adaptador.gravar(chave, Buffer.from('v2'), { sobrescrever: true });
    const aberto = await adaptador.abrir(chave);
    expect(await lerFluxo(aberto!.fluxo)).toEqual(Buffer.from('v2'));
  });

  it('retorna null para arquivo inexistente e apaga sem falhar', async () => {
    expect(await adaptador.abrir('marca/nao-existe.webp')).toBeNull();
    await expect(adaptador.apagar('marca/nao-existe.webp')).resolves.toBeUndefined();
  });

  it('respeita UPLOADS_DIR dinamicamente quando o diretório base não é fixado', async () => {
    const anterior = process.env.UPLOADS_DIR;
    process.env.UPLOADS_DIR = pastaTmp;
    try {
      const dinamico = new AdaptadorArmazenamentoLocal();
      const chave = 'agora/12345678-1234-1234-1234-123456789abc.webp';
      await dinamico.gravar(chave, Buffer.from('agora'));
      const aberto = await dinamico.abrir(chave);
      expect(aberto?.tamanho).toBe(5);
      expect(await lerFluxo(aberto!.fluxo)).toEqual(Buffer.from('agora'));
    } finally {
      if (anterior === undefined) delete process.env.UPLOADS_DIR;
      else process.env.UPLOADS_DIR = anterior;
    }
  });
});

describe('AdaptadorArmazenamentoGcs', () => {
  function criarClienteMemoria() {
    const objetos = new Map<string, { dados: Buffer; contentType?: string }>();
    const chamadasSave: Array<{ nome: string; opcoes: unknown }> = [];

    const cliente: ClienteGcsMinimo = {
      bucket: () => ({
        file: (nome: string): ArquivoGcsMinimo => ({
          save: async (data, options) => {
            chamadasSave.push({ nome, opcoes: options });
            if (options?.preconditionOpts?.ifGenerationMatch === 0 && objetos.has(nome)) {
              throw new Error('Objeto já existe');
            }
            objetos.set(nome, { dados: Buffer.from(data), contentType: options?.contentType });
          },
          exists: async () => [objetos.has(nome)],
          getMetadata: async () => {
            const item = objetos.get(nome);
            if (!item) {
              const erro = new Error('Não encontrado') as Error & { code: number };
              erro.code = 404;
              throw erro;
            }
            return [{ size: String(item.dados.length) }];
          },
          createReadStream: () => {
            const item = objetos.get(nome);
            return Readable.from(item ? [item.dados] : []);
          },
          delete: async () => {
            objetos.delete(nome);
          },
        }),
      }),
    };

    return { cliente, objetos, chamadasSave };
  }

  it('grava com contentType e pré-condição de não sobrescrever, lê em streaming e apaga', async () => {
    const { cliente, objetos, chamadasSave } = criarClienteMemoria();
    const adaptador = new AdaptadorArmazenamentoGcs({
      bucket: 'combina-uploads',
      prefixo: 'prod',
      cliente,
    });

    const dados = Buffer.from('%PDF-1.4\nconteudo');
    const chave = 'chat/12345678-1234-1234-1234-123456789abc.pdf';
    await adaptador.gravar(chave, dados, { tipoConteudo: 'application/pdf' });

    expect(objetos.has(`prod/${chave}`)).toBe(true);
    expect(chamadasSave[0]).toEqual({
      nome: `prod/${chave}`,
      opcoes: {
        resumable: false,
        contentType: 'application/pdf',
        preconditionOpts: { ifGenerationMatch: 0 },
      },
    });

    await expect(adaptador.gravar(chave, Buffer.from('outro'))).rejects.toThrow('Objeto já existe');

    const aberto = await adaptador.abrir(chave);
    expect(aberto).not.toBeNull();
    expect(aberto!.tamanho).toBe(dados.length);
    expect(await lerFluxo(aberto!.fluxo)).toEqual(dados);

    await adaptador.apagar(chave);
    expect(await adaptador.abrir(chave)).toBeNull();
  });

  it('funciona sem prefixo e retorna null para objeto inexistente', async () => {
    const { cliente } = criarClienteMemoria();
    const adaptador = new AdaptadorArmazenamentoGcs({ bucket: 'combina-uploads', cliente });

    expect(adaptador.chaveObjeto('perfil/foto.webp')).toBe('perfil/foto.webp');
    expect(await adaptador.abrir('perfil/foto.webp')).toBeNull();
  });

  it('recusa bucket vazio e travessia de diretório', () => {
    const { cliente } = criarClienteMemoria();
    expect(() => new AdaptadorArmazenamentoGcs({ bucket: '  ', cliente })).toThrow('GCS_BUCKET');
    const adaptador = new AdaptadorArmazenamentoGcs({ bucket: 'combina-uploads', cliente });
    expect(() => adaptador.chaveObjeto('../segredo.txt')).toThrow('Caminho de arquivo inválido');
  });
});

describe('criarAdaptadorArmazenamento (factory)', () => {
  it('usa local por padrão e escolhe gcs quando configurado', () => {
    expect(interpretarModoArmazenamento(undefined)).toBe('local');
    expect(interpretarModoArmazenamento('')).toBe('local');
    expect(interpretarModoArmazenamento('local')).toBe('local');
    expect(interpretarModoArmazenamento('gcs')).toBe('gcs');

    expect(criarAdaptadorArmazenamento({})).toBeInstanceOf(AdaptadorArmazenamentoLocal);

    const clienteFake: ClienteGcsMinimo = {
      bucket: () => ({
        file: () => {
          throw new Error('não chamado');
        },
      }),
    };
    const gcs = criarAdaptadorArmazenamento(
      { ARMAZENAMENTO: 'gcs', GCS_BUCKET: 'meu-bucket' },
      clienteFake,
    );
    expect(gcs).toBeInstanceOf(AdaptadorArmazenamentoGcs);
    expect(gcs.modo).toBe('gcs');
  });

  it('falha cedo para modo desconhecido ou gcs sem GCS_BUCKET', () => {
    expect(() => criarAdaptadorArmazenamento({ ARMAZENAMENTO: 's3' })).toThrow('ARMAZENAMENTO inválido');
    expect(() => criarAdaptadorArmazenamento({ ARMAZENAMENTO: 'gcs' })).toThrow('GCS_BUCKET');
  });
});
