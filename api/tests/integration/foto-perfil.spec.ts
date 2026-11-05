import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { AppModule } from '../../src/app.module';
import { PerfilUsuario } from '../../src/generated/prisma/client';
import { MailService } from '../../src/shared/mail/mail.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Foto de perfil (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pasta: string;
  let token: string;
  let usuarioId: string;

  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'uploads-perfil-'));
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

  // As tabelas são limpas antes de cada teste (setup), então a conta é criada a cada um.
  beforeEach(async () => {
    const email = `foto-${Date.now()}-${Math.floor(Math.random() * 1e6)}@teste.com`;
    const r = await request(app.getHttpServer()).post('/auth/cadastro').send({ nome: 'Pessoa Foto', email, senha: 'Senha@123456', perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    token = r.body.accessToken;
    usuarioId = r.body.usuario.id;
  });

  afterAll(async () => {
    await app?.close();
    rmSync(pasta, { recursive: true, force: true });
  });

  const jpeg = (l = 800, a = 600) => sharp({ create: { width: l, height: a, channels: 3, background: { r: 217, g: 56, b: 30 } } }).jpeg().toBuffer();
  const enviar = (dados: Buffer, nome = 'foto.jpg') => request(app.getHttpServer()).post('/conta/foto').set('Authorization', `Bearer ${token}`).attach('arquivo', dados, nome);

  it('recusa sem login', async () => {
    await request(app.getHttpServer()).post('/conta/foto').attach('arquivo', await jpeg(), 'x.jpg').expect(401);
  });

  it('aceita uma foto, recorta em quadrado WebP, guarda só o nome gerado e serve com cabeçalhos seguros', async () => {
    const r = await enviar(await jpeg(800, 600), '../../etc/passwd.jpg').expect(201);
    expect(r.body.fotoUrl).toMatch(/^\/arquivos\/perfil\/[0-9a-f-]{36}\.webp$/);
    expect(r.body.fotoUrl).not.toContain('passwd');
    const nome = (r.body.fotoUrl as string).split('/').pop() as string;
    const meta = await sharp(readFileSync(join(pasta, 'perfil', nome))).metadata();
    expect(meta.format).toBe('webp');
    expect([meta.width, meta.height]).toEqual([512, 512]);
    expect((await prisma.usuario.findUnique({ where: { id: usuarioId } }))?.fotoUrl).toBe(r.body.fotoUrl);
    const servido = await request(app.getHttpServer()).get(r.body.fotoUrl).expect(200);
    expect(servido.headers['content-type']).toBe('image/webp');
    expect(servido.headers['x-content-type-options']).toBe('nosniff');
    const conta = await request(app.getHttpServer()).get('/conta').set('Authorization', `Bearer ${token}`).expect(200);
    expect(conta.body.fotoUrl).toBe(r.body.fotoUrl);
  });

  it('descarta EXIF (incluindo GPS) da foto enviada', async () => {
    const comExif = await sharp({ create: { width: 300, height: 300, channels: 3, background: '#fff' } })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'dados-pessoais-no-exif' } })
      .toBuffer();
    expect((await sharp(comExif).metadata()).exif).toBeDefined();
    const r = await enviar(comExif).expect(201);
    const bytes = readFileSync(join(pasta, 'perfil', (r.body.fotoUrl as string).split('/').pop() as string));
    expect((await sharp(bytes).metadata()).exif).toBeUndefined();
    expect(bytes.includes(Buffer.from('dados-pessoais-no-exif'))).toBe(false);
  });

  it('trocar a foto apaga o arquivo anterior', async () => {
    const a = await enviar(await jpeg()).expect(201);
    const arquivoA = join(pasta, 'perfil', (a.body.fotoUrl as string).split('/').pop() as string);
    expect(existsSync(arquivoA)).toBe(true);
    await enviar(await jpeg(500, 500)).expect(201);
    expect(existsSync(arquivoA)).toBe(false);
  });

  it('recusa arquivo malicioso disfarçado de imagem (extensão e tipo enganam, os bytes não)', async () => {
    await enviar(Buffer.from('<?php system($_GET["c"]); ?>'), 'foto.jpg').expect(400);
    await enviar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'foto.png').expect(400);
    await enviar(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('não é jpeg de verdade')]), 'foto.jpg').expect(400);
  });

  it('recusa foto maior que 2 MB', async () => {
    const grande = await sharp({ create: { width: 3000, height: 3000, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).jpeg({ quality: 100 }).toBuffer();
    expect(grande.length).toBeGreaterThan(2 * 1024 * 1024);
    const r = await enviar(grande);
    expect([400, 413]).toContain(r.status);
  });

  it('não serve nome fora do padrão nem arquivo inexistente', async () => {
    await request(app.getHttpServer()).get('/arquivos/perfil/..%2F..%2Fetc%2Fpasswd').expect(404);
    await request(app.getHttpServer()).get('/arquivos/perfil/foto.webp').expect(404);
    await request(app.getHttpServer()).get('/arquivos/perfil/00000000-0000-4000-8000-000000000000.webp').expect(404);
  });

  it('remover a foto limpa o campo e apaga o arquivo', async () => {
    const r = await enviar(await jpeg()).expect(201);
    const arquivo = join(pasta, 'perfil', (r.body.fotoUrl as string).split('/').pop() as string);
    await request(app.getHttpServer()).delete('/conta/foto').set('Authorization', `Bearer ${token}`).expect(204);
    expect(existsSync(arquivo)).toBe(false);
    expect((await prisma.usuario.findUnique({ where: { id: usuarioId } }))?.fotoUrl).toBeNull();
  });

  it('PATCH /conta/perfil não aceita fotoUrl (não dá para apontar para URL externa)', async () => {
    await request(app.getHttpServer()).patch('/conta/perfil').set('Authorization', `Bearer ${token}`).send({ fotoUrl: 'https://evil.example/x.png' }).expect(400);
  });
});
