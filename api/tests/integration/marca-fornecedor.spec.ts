import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { AppModule } from '../../src/app.module';
import { MailService } from '../../src/shared/mail/mail.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const SENHA = 'Senha@123456';

describe('Logo e capa do fornecedor (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pasta: string;
  let tokenForn: string;
  let tokenOrg: string;
  let perfilId: string;

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const jpeg = (l = 800, a = 600) => sharp({ create: { width: l, height: a, channels: 3, background: { r: 217, g: 56, b: 30 } } }).jpeg().toBuffer();
  const enviar = (tipo: string, dados: Buffer, token = tokenForn) => http().post(`/fornecedores/marca/${tipo}`).set(auth(token)).attach('arquivo', dados, 'x.jpg');

  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'uploads-marca-'));
    process.env.UPLOADS_DIR = pasta;
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .overrideProvider(MailService)
      .useValue({ enviar: jest.fn().mockResolvedValue(undefined) })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    const sufixo = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const cad = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') =>
      (await http().post('/auth/cadastro').send({ nome, email, senha: SENHA, perfil,
        aceiteTermosVersao: '1.0',
      }).expect(201)).body.accessToken as string;
    tokenForn = await cad('Flor', `marca-f-${sufixo}@teste.com`, 'FORNECEDOR');
    tokenOrg = await cad('Org', `marca-o-${sufixo}@teste.com`, 'ORGANIZADOR');
    perfilId = (await http().put('/fornecedores/meu-perfil').set(auth(tokenForn)).send({ nomeComercial: 'Flor Decor', descricao: 'Decoração', municipioId: 2927408 }).expect(200)).body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilId }, data: { statusAprovacao: 'APROVADO' } });
  });

  afterAll(async () => {
    await app?.close();
    rmSync(pasta, { recursive: true, force: true });
  });

  it('recusa sem login e para organizador', async () => {
    await http().post('/fornecedores/marca/logo').attach('arquivo', await jpeg(), 'x.jpg').expect(401);
    await enviar('logo', await jpeg(), tokenOrg).expect(403);
  });

  it('logo vira WebP quadrada 512 e capa 1920×640, sem EXIF, com nome gerado', async () => {
    const comExif = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#fff' } }).jpeg().withExif({ IFD0: { Copyright: 'segredo-no-exif' } }).toBuffer();
    const logo = await enviar('logo', comExif).expect(201);
    const capa = await enviar('capa', await jpeg(2400, 1200)).expect(201);
    expect(logo.body.url).toMatch(/^\/arquivos\/marca\/[0-9a-f-]{36}\.webp$/);
    const arquivo = (u: string) => join(pasta, 'marca', u.split('/').pop() as string);
    const mLogo = await sharp(readFileSync(arquivo(logo.body.url))).metadata();
    const mCapa = await sharp(readFileSync(arquivo(capa.body.url))).metadata();
    expect([mLogo.format, mLogo.width, mLogo.height]).toEqual(['webp', 512, 512]);
    expect([mCapa.width, mCapa.height]).toEqual([1920, 640]);
    expect(mLogo.exif).toBeUndefined();
    expect(readFileSync(arquivo(logo.body.url)).includes(Buffer.from('segredo-no-exif'))).toBe(false);
    const servido = await http().get(logo.body.url).expect(200);
    expect(servido.headers['content-type']).toBe('image/webp');
    expect(servido.headers['x-content-type-options']).toBe('nosniff');
    const loja = await http().get(`/fornecedores/${perfilId}`).set(auth(tokenOrg)).expect(200);
    expect(loja.body.logoUrl).toBe(logo.body.url);
    expect(loja.body.capaUrl).toBe(capa.body.url);
  });

  it('trocar apaga o arquivo antigo; remover limpa o campo', async () => {
    const a = await enviar('logo', await jpeg()).expect(201);
    const antigo = join(pasta, 'marca', (a.body.url as string).split('/').pop() as string);
    expect(existsSync(antigo)).toBe(true);
    await enviar('logo', await jpeg(300, 300)).expect(201);
    expect(existsSync(antigo)).toBe(false);
    await http().delete('/fornecedores/marca/logo').set(auth(tokenForn)).expect(204);
    expect((await prisma.perfilFornecedor.findUnique({ where: { id: perfilId } }))?.logoUrl).toBeNull();
  });

  it('recusa arquivo disfarçado, tipo inválido e arquivo grande demais', async () => {
    await enviar('logo', Buffer.from('<?php system($_GET["c"]); ?>')).expect(400);
    await enviar('banner', await jpeg()).expect(400);
    await enviar('capa', Buffer.alloc(5 * 1024 * 1024 + 10, 1)).expect(413);
  });

  it('não serve nomes fora do padrão (travessia)', async () => {
    await http().get('/arquivos/marca/..%2F..%2Fetc%2Fpasswd').expect(404);
    await http().get('/arquivos/marca/qualquer.webp').expect(404);
  });
});
