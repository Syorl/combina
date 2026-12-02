import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import {
  AdaptadorArmazenamentoGcs,
  AdaptadorArmazenamentoLocal,
  AdaptadorArmazenamentoS3,
  criarAdaptadorArmazenamento,
  interpretarForcePathStyle,
  interpretarModoArmazenamento,
  normalizarCaminhoRelativo,
  type ArquivoGcsMinimo,
  type ClienteGcsMinimo,
  type ClienteS3Minimo,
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

describe('AdaptadorArmazenamentoS3', () => {
  const CONFIG_BASE = {
    endpoint: 'https://proj.storage.supabase.co/storage/v1/s3',
    regiao: 'sa-east-1',
    bucket: 'combina-uploads',
    accessKeyId: 'chave-teste',
    secretAccessKey: 'segredo-teste',
    forcePathStyle: true,
  };

  function criarClienteS3Memoria() {
    const objetos = new Map<string, { dados: Buffer; contentType?: string }>();
    const comandos: unknown[] = [];

    const cliente: ClienteS3Minimo = {
      send: async (comando: unknown) => {
        comandos.push(comando);
        if (comando instanceof PutObjectCommand) {
          const { Key, Body, ContentType, IfNoneMatch } = comando.input;
          if (!Key) throw new Error('Key obrigatória');
          if (IfNoneMatch === '*' && objetos.has(Key)) {
            const erro = new Error('PreconditionFailed') as Error & { name: string; $metadata: { httpStatusCode: number } };
            erro.name = 'PreconditionFailed';
            erro.$metadata = { httpStatusCode: 412 };
            throw erro;
          }
          const buf = Buffer.isBuffer(Body) ? Buffer.from(Body) : Buffer.from(String(Body ?? ''));
          objetos.set(Key, { dados: buf, contentType: ContentType });
          return {};
        }
        if (comando instanceof GetObjectCommand) {
          const { Key } = comando.input;
          const item = Key ? objetos.get(Key) : undefined;
          if (!item) {
            const erro = new Error('NoSuchKey') as Error & { name: string; $metadata: { httpStatusCode: number } };
            erro.name = 'NoSuchKey';
            erro.$metadata = { httpStatusCode: 404 };
            throw erro;
          }
          return {
            Body: Readable.from([item.dados]),
            ContentLength: item.dados.length,
          };
        }
        if (comando instanceof DeleteObjectCommand) {
          if (comando.input.Key) objetos.delete(comando.input.Key);
          return {};
        }
        throw new Error('Comando inesperado no mock S3');
      },
    };

    return { cliente, objetos, comandos };
  }

  it('grava objeto privado com contentType e IfNoneMatch, lê em streaming e apaga', async () => {
    const { cliente, objetos, comandos } = criarClienteS3Memoria();
    const adaptador = new AdaptadorArmazenamentoS3({
      ...CONFIG_BASE,
      prefixo: 'uploads',
      cliente,
    });

    const dados = Buffer.from('imagem-webp-privada');
    const chave = 'portfolio/12345678-1234-1234-1234-123456789abc.webp';
    await adaptador.gravar(chave, dados, { tipoConteudo: 'image/webp' });

    expect(objetos.has(`uploads/${chave}`)).toBe(true);
    const putCmd = comandos[0] as PutObjectCommand;
    expect(putCmd).toBeInstanceOf(PutObjectCommand);
    expect(putCmd.input).toMatchObject({
      Bucket: 'combina-uploads',
      Key: `uploads/${chave}`,
      ContentType: 'image/webp',
      IfNoneMatch: '*',
    });
    expect(putCmd.input.ACL).toBeUndefined();

    // Sem sobrescrever, recusa gravar novamente na mesma chave
    await expect(adaptador.gravar(chave, Buffer.from('outro'))).rejects.toThrow('PreconditionFailed');

    // Com sobrescrever: true, substitui sem IfNoneMatch
    const novoConteudo = Buffer.from('imagem-webp-atualizada');
    await adaptador.gravar(chave, novoConteudo, { tipoConteudo: 'image/webp', sobrescrever: true });

    const aberto = await adaptador.abrir(chave);
    expect(aberto).not.toBeNull();
    expect(aberto!.tamanho).toBe(novoConteudo.length);
    expect(await lerFluxo(aberto!.fluxo)).toEqual(novoConteudo);

    await adaptador.apagar(chave);
    expect(await adaptador.abrir(chave)).toBeNull();
  });

  it('funciona sem prefixo, retorna null para NoSuchKey e aceita Web ReadableStream', async () => {
    const adaptador = new AdaptadorArmazenamentoS3({
      ...CONFIG_BASE,
      cliente: {
        send: async (comando: unknown) => {
          if (comando instanceof GetObjectCommand && comando.input.Key === 'perfil/web.webp') {
            const bytes = new Uint8Array(Buffer.from('web-stream'));
            const webStream = new ReadableStream({
              start(controller) {
                controller.enqueue(bytes);
                controller.close();
              },
            });
            return { Body: webStream, ContentLength: bytes.byteLength };
          }
          const erro = new Error('Not Found') as Error & { $metadata: { httpStatusCode: number } };
          erro.$metadata = { httpStatusCode: 404 };
          throw erro;
        },
      },
    });

    expect(adaptador.chaveObjeto('perfil/web.webp')).toBe('perfil/web.webp');
    const aberto = await adaptador.abrir('perfil/web.webp');
    expect(aberto).not.toBeNull();
    expect(aberto!.tamanho).toBe(10);
    expect(await lerFluxo(aberto!.fluxo)).toEqual(Buffer.from('web-stream'));

    expect(await adaptador.abrir('perfil/inexistente.webp')).toBeNull();
    await expect(adaptador.apagar('perfil/inexistente.webp')).resolves.toBeUndefined();
  });

  it('bloqueia path traversal e recusa parâmetros obrigatórios ausentes ou inválidos', () => {
    const { cliente } = criarClienteS3Memoria();
    const adaptador = new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, cliente });
    expect(() => adaptador.chaveObjeto('../segredo.txt')).toThrow('Caminho de arquivo inválido');
    expect(() => adaptador.chaveObjeto('chat/../../etc/passwd')).toThrow('Caminho de arquivo inválido');
    expect(() => adaptador.chaveObjeto('/absoluto.webp')).toThrow('Caminho de arquivo inválido');

    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, endpoint: '', cliente })).toThrow('S3_ENDPOINT');
    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, endpoint: 'ftp://invalido', cliente })).toThrow('S3_ENDPOINT');
    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, regiao: ' ', cliente })).toThrow('S3_REGIAO');
    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, bucket: '', cliente })).toThrow('S3_BUCKET');
    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, accessKeyId: '', cliente })).toThrow('S3_ACCESS_KEY_ID');
    expect(() => new AdaptadorArmazenamentoS3({ ...CONFIG_BASE, secretAccessKey: '', cliente })).toThrow('S3_SECRET_ACCESS_KEY');
  });
});

describe('criarAdaptadorArmazenamento (factory)', () => {
  it('usa local por padrão e escolhe gcs ou s3 quando configurado', () => {
    expect(interpretarModoArmazenamento(undefined)).toBe('local');
    expect(interpretarModoArmazenamento('')).toBe('local');
    expect(interpretarModoArmazenamento('local')).toBe('local');
    expect(interpretarModoArmazenamento('gcs')).toBe('gcs');
    expect(interpretarModoArmazenamento('s3')).toBe('s3');
    expect(interpretarForcePathStyle(undefined)).toBe(true);
    expect(interpretarForcePathStyle('true')).toBe(true);
    expect(interpretarForcePathStyle('false')).toBe(false);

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

    const clienteS3Fake: ClienteS3Minimo = {
      send: async () => {
        throw new Error('não chamado');
      },
    };
    const s3 = criarAdaptadorArmazenamento(
      {
        ARMAZENAMENTO: 's3',
        S3_ENDPOINT: 'http://localhost:9000',
        S3_REGIAO: 'us-east-1',
        S3_BUCKET: 'combina-uploads',
        S3_ACCESS_KEY_ID: 'minio',
        S3_SECRET_ACCESS_KEY: 'minio12345',
        S3_FORCE_PATH_STYLE: 'true',
      },
      { s3: clienteS3Fake },
    );
    expect(s3).toBeInstanceOf(AdaptadorArmazenamentoS3);
    expect(s3.modo).toBe('s3');
  });

  it('falha cedo para modo desconhecido, gcs sem bucket ou s3 incompleto', () => {
    expect(() => criarAdaptadorArmazenamento({ ARMAZENAMENTO: 'azure' })).toThrow('ARMAZENAMENTO inválido');
    expect(() => criarAdaptadorArmazenamento({ ARMAZENAMENTO: 'gcs' })).toThrow('GCS_BUCKET');
    expect(() => criarAdaptadorArmazenamento({ ARMAZENAMENTO: 's3' })).toThrow('S3_ENDPOINT');
    expect(() => interpretarForcePathStyle('sim')).toThrow('S3_FORCE_PATH_STYLE inválido');
  });
});
