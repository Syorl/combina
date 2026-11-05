import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const SENHA = 'SenhaSegura123!';

describe('Portfólio do fornecedor e upload seguro (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pasta: string;
  let tokenForn: string;
  let tokenFornB: string;
  let tokenOrg: string;
  let perfilId: string;
  let perfilBId: string;

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const arquivosGravados = () => (existsSync(join(pasta, 'portfolio')) ? readdirSync(join(pasta, 'portfolio')) : []);

  const jpeg = (largura = 800, altura = 600) =>
    sharp({ create: { width: largura, height: altura, channels: 3, background: { r: 217, g: 56, b: 30 } } }).jpeg().toBuffer();

  const enviar = (token: string, conteudo: Buffer | string, nome = 'foto.jpg', campos: Record<string, string> = {}) => {
    let req = http().post('/fornecedores/portfolio').set(auth(token));
    for (const [k, v] of Object.entries(campos)) req = req.field(k, v);
    return req.attach('arquivo', Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(conteudo), nome);
  };

  beforeAll(async () => {
    pasta = mkdtempSync(join(tmpdir(), 'uploads-teste-'));
    process.env.UPLOADS_DIR = pasta;
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.UPLOADS_DIR;
    rmSync(pasta, { recursive: true, force: true });
  });

  beforeEach(async () => {
    rmSync(join(pasta, 'portfolio'), { recursive: true, force: true });
    const cad = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') =>
      (await http().post('/auth/cadastro').send({ nome, email, senha: SENHA, perfil,
        aceiteTermosVersao: '1.0',
      }).expect(201)).body.accessToken as string;
    tokenForn = await cad('Fornecedor Flor', 'flor@teste.com', 'FORNECEDOR');
    tokenFornB = await cad('Fornecedor Bruno', 'bruno@teste.com', 'FORNECEDOR');
    tokenOrg = await cad('Org Ana', 'ana@teste.com', 'ORGANIZADOR');
    const perfil = (token: string, nome: string) =>
      http().put('/fornecedores/meu-perfil').set(auth(token)).send({ nomeComercial: nome, descricao: 'Decoração', municipioId: 2927408 }).expect(200);
    perfilId = (await perfil(tokenForn, 'Flor Decor')).body.id;
    perfilBId = (await perfil(tokenFornB, 'Bruno Buffet')).body.id;
    await prisma.perfilFornecedor.updateMany({ data: { statusAprovacao: 'APROVADO' } });
  });

  describe('Envio', () => {
    it('aceita JPG real: reprocessa para WebP, gera miniatura, nome UUID e ignora o nome enviado', async () => {
      const r = await enviar(tokenForn, await jpeg(4000, 3000), '../../../etc/passwd.jpg', { descricaoAlt: 'Mesa de casamento com flores', tipoEvento: 'Casamento' }).expect(201);
      expect(r.body).toMatchObject({ descricaoAlt: 'Mesa de casamento com flores', tipoEvento: 'Casamento', ordem: 0, publicada: true });
      expect(r.body.largura).toBeLessThanOrEqual(1920);
      expect(r.body.altura).toBeLessThanOrEqual(1080);
      expect(r.body.url).toMatch(/^\/arquivos\/portfolio\/[0-9a-f-]{36}\.webp$/);
      expect(r.body.urlMiniatura).toMatch(/^\/arquivos\/portfolio\/[0-9a-f-]{36}\.webp$/);
      expect(JSON.stringify(r.body)).not.toContain('passwd');

      const gravados = arquivosGravados();
      expect(gravados).toHaveLength(2);
      for (const nome of gravados) {
        expect(nome).toMatch(/^[0-9a-f-]{36}\.webp$/);
        expect((await sharp(readFileSync(join(pasta, 'portfolio', nome))).metadata()).format).toBe('webp');
      }
      expect((await prisma.registroAuditoria.findMany({ where: { acao: 'PORTFOLIO_FOTO_ENVIADA' } }))).toHaveLength(1);
    });

    it('remove EXIF/GPS do arquivo gravado', async () => {
      const comExif = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#fff' } })
        .jpeg()
        .withExif({ IFD0: { Copyright: 'segredo-do-autor' }, IFD3: { GPSLatitudeRef: 'S' } })
        .toBuffer();
      await enviar(tokenForn, comExif).expect(201);
      for (const nome of arquivosGravados()) {
        const bytes = readFileSync(join(pasta, 'portfolio', nome));
        expect((await sharp(bytes).metadata()).exif).toBeUndefined();
        expect(bytes.toString('latin1')).not.toContain('segredo-do-autor');
      }
    });

    it('aceita PNG e WebP, e foto sem descrição fica pendente (não publicada)', async () => {
      const png = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#000' } }).png().toBuffer();
      const webp = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#000' } }).webp().toBuffer();
      const a = await enviar(tokenForn, png, 'a.png').expect(201);
      const b = await enviar(tokenForn, webp, 'b.webp').expect(201);
      expect([a.body.publicada, b.body.publicada]).toEqual([false, false]);
      expect([a.body.ordem, b.body.ordem]).toEqual([0, 1]);
    });

    it('recusa arquivo falso com extensão .jpg (texto, HTML, script)', async () => {
      for (const falso of ['isto é texto puro', '<!doctype html><script>alert(1)</script>', '#!/bin/sh\nrm -rf /']) {
        await enviar(tokenForn, falso, 'foto.jpg').expect(415);
      }
      expect(arquivosGravados()).toHaveLength(0);
    });

    it('recusa SVG (mesmo com extensão .png) e GIF', async () => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>';
      await enviar(tokenForn, svg, 'logo.svg').expect(415);
      await enviar(tokenForn, svg, 'logo.png').expect(415);
      await enviar(tokenForn, Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'latin1'), 'a.gif').expect(415);
      expect(arquivosGravados()).toHaveLength(0);
    });

    it('recusa imagem corrompida (cabeçalho de JPG com conteúdo quebrado)', async () => {
      const boa = await jpeg(60, 60);
      await enviar(tokenForn, Buffer.concat([boa.subarray(0, 100), Buffer.alloc(50, 7)]), 'quebrada.jpg').expect(415);
      expect(arquivosGravados()).toHaveLength(0);
    });

    it('recusa arquivo de 6 MB (limite de 5 MB) sem gravar nada', async () => {
      const grande = Buffer.concat([await jpeg(100, 100), Buffer.alloc(6 * 1024 * 1024, 1)]);
      await enviar(tokenForn, grande).expect(413);
      expect(arquivosGravados()).toHaveLength(0);
      expect(await prisma.fotoPortfolio.count()).toBe(0);
    });

    it('recusa requisição sem arquivo e campos extras', async () => {
      await http().post('/fornecedores/portfolio').set(auth(tokenForn)).field('descricaoAlt', 'sem foto').expect(400);
      await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'ok', perfilFornecedorId: perfilBId }).expect(400);
      await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'x'.repeat(201) }).expect(400);
    });

    it('limita a 30 fotos por fornecedor (409)', async () => {
      await prisma.fotoPortfolio.createMany({
        data: Array.from({ length: 30 }, (_, i) => ({ perfilFornecedorId: perfilId, arquivo: `${'0'.repeat(8)}-0000-0000-0000-${String(i).padStart(12, '0')}.webp`, miniatura: `${'1'.repeat(8)}-0000-0000-0000-${String(i).padStart(12, '0')}.webp`, largura: 10, altura: 10, ordem: i })),
      });
      await enviar(tokenForn, await jpeg()).expect(409);
      // o outro fornecedor não é afetado
      await enviar(tokenFornB, await jpeg()).expect(201);
    });

    it('só FORNECEDOR dono: organizador 403, sem token 401', async () => {
      await enviar(tokenOrg, await jpeg()).expect(403);
      await http().post('/fornecedores/portfolio').attach('arquivo', await jpeg(), 'a.jpg').expect(401);
      await http().get('/fornecedores/portfolio').set(auth(tokenOrg)).expect(403);
    });
  });

  describe('Gestão (dono)', () => {
    it('lista as fotos do dono (inclusive pendentes), em ordem, sem confundir com GET /fornecedores/:id', async () => {
      await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'Primeira' }).expect(201);
      await enviar(tokenForn, await jpeg(), 'b.jpg').expect(201);
      const r = await http().get('/fornecedores/portfolio').set(auth(tokenForn)).expect(200);
      expect(r.body.limite).toBe(30);
      expect(r.body.fotos.map((f: { publicada: boolean }) => f.publicada)).toEqual([true, false]);
      expect((await http().get('/fornecedores/portfolio').set(auth(tokenFornB)).expect(200)).body.fotos).toHaveLength(0);
    });

    it('PATCH atualiza descrição, tipo e ordem; descrição vazia despublica', async () => {
      const f = (await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'Antes' }).expect(201)).body;
      const r = await http().patch(`/fornecedores/portfolio/${f.id}`).set(auth(tokenForn)).send({ descricaoAlt: 'Depois', tipoEvento: 'Corporativo', ordem: 5 }).expect(200);
      expect(r.body).toMatchObject({ descricaoAlt: 'Depois', tipoEvento: 'Corporativo', ordem: 5, publicada: true });
      const vazio = await http().patch(`/fornecedores/portfolio/${f.id}`).set(auth(tokenForn)).send({ descricaoAlt: '' }).expect(200);
      expect(vazio.body).toMatchObject({ descricaoAlt: null, publicada: false });
      await http().patch(`/fornecedores/portfolio/${f.id}`).set(auth(tokenForn)).send({ arquivo: 'x.webp' }).expect(400);
    });

    it('foto de outro fornecedor: PATCH e DELETE respondem 404 e nada muda', async () => {
      const f = (await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'Minha' }).expect(201)).body;
      await http().patch(`/fornecedores/portfolio/${f.id}`).set(auth(tokenFornB)).send({ descricaoAlt: 'Invadida' }).expect(404);
      await http().delete(`/fornecedores/portfolio/${f.id}`).set(auth(tokenFornB)).expect(404);
      expect(await prisma.fotoPortfolio.count()).toBe(1);
      expect(arquivosGravados()).toHaveLength(2);
      expect((await prisma.fotoPortfolio.findFirstOrThrow()).descricaoAlt).toBe('Minha');
    });

    it('DELETE apaga o registro e os dois arquivos do disco, e audita', async () => {
      const f = (await enviar(tokenForn, await jpeg(), 'a.jpg').expect(201)).body;
      expect(arquivosGravados()).toHaveLength(2);
      await http().delete(`/fornecedores/portfolio/${f.id}`).set(auth(tokenForn)).expect(204);
      expect(arquivosGravados()).toHaveLength(0);
      expect(await prisma.fotoPortfolio.count()).toBe(0);
      expect(await prisma.registroAuditoria.count({ where: { acao: 'PORTFOLIO_FOTO_REMOVIDA' } })).toBe(1);
      await http().delete(`/fornecedores/portfolio/${f.id}`).set(auth(tokenForn)).expect(404);
      await http().delete('/fornecedores/portfolio/nao-e-uuid').set(auth(tokenForn)).expect(400);
    });

    it('PUT /ordem reordena e exige exatamente as fotos do fornecedor', async () => {
      const ids: string[] = [];
      for (const n of ['a', 'b', 'c']) ids.push((await enviar(tokenForn, await jpeg(), `${n}.jpg`, { descricaoAlt: n }).expect(201)).body.id);
      const r = await http().put('/fornecedores/portfolio/ordem').set(auth(tokenForn)).send({ ids: [ids[2], ids[0], ids[1]] }).expect(200);
      expect(r.body.fotos.map((f: { id: string }) => f.id)).toEqual([ids[2], ids[0], ids[1]]);
      await http().put('/fornecedores/portfolio/ordem').set(auth(tokenForn)).send({ ids: [ids[0], ids[1]] }).expect(400);
      const doB = (await enviar(tokenFornB, await jpeg(), 'x.jpg').expect(201)).body.id;
      await http().put('/fornecedores/portfolio/ordem').set(auth(tokenForn)).send({ ids: [ids[0], ids[1], doB] }).expect(400);
      await http().put('/fornecedores/portfolio/ordem').set(auth(tokenForn)).send({ ids: [ids[0], ids[0], ids[1]] }).expect(400);
    });
  });

  describe('Loja pública e entrega dos arquivos', () => {
    let publica: { id: string; url: string; urlMiniatura: string };
    let pendente: { id: string; url: string };

    beforeEach(async () => {
      publica = (await enviar(tokenForn, await jpeg(), 'a.jpg', { descricaoAlt: 'Mesa posta', tipoEvento: 'Casamento' }).expect(201)).body;
      pendente = (await enviar(tokenForn, await jpeg(), 'b.jpg').expect(201)).body;
    });

    it('GET /fornecedores/:id mostra só as fotos com descrição', async () => {
      const r = await http().get(`/fornecedores/${perfilId}`).set(auth(tokenOrg)).expect(200);
      expect(r.body.fotos).toHaveLength(1);
      expect(r.body.fotos[0]).toMatchObject({ id: publica.id, descricaoAlt: 'Mesa posta', tipoEvento: 'Casamento', url: publica.url });
      expect(JSON.stringify(r.body.fotos)).not.toContain(pendente.id);
      expect((await http().get(`/fornecedores/${perfilBId}`).set(auth(tokenOrg)).expect(200)).body.fotos).toEqual([]);
    });

    it('serve a foto pública com tipo fixo, nosniff e cache longo (com ou sem login)', async () => {
      for (const token of [tokenOrg, tokenFornB, undefined]) {
        const req = http().get(publica.url);
        const r = await (token ? req.set(auth(token)) : req).expect(200);
        expect(r.headers['content-type']).toBe('image/webp');
        expect(r.headers['x-content-type-options']).toBe('nosniff');
        expect(r.headers['cache-control']).toContain('immutable');
        expect(r.headers['content-disposition']).toBe('inline');
      }
      await http().get(publica.urlMiniatura).expect(200);
    });

    it('foto pendente: só o dono vê (cache privado); anônimo, outro fornecedor e organizador recebem 404', async () => {
      await http().get(pendente.url).expect(404);
      await http().get(pendente.url).set(auth(tokenFornB)).expect(404);
      await http().get(pendente.url).set(auth(tokenOrg)).expect(404);
      const dono = await http().get(pendente.url).set(auth(tokenForn)).expect(200);
      expect(dono.headers['cache-control']).toContain('private');
      expect(dono.headers['cache-control']).not.toContain('immutable');
    });

    it('fornecedor não aprovado ou bloqueado: nada é público (o dono ainda vê)', async () => {
      await prisma.perfilFornecedor.update({ where: { id: perfilId }, data: { statusAprovacao: 'SUSPENSO' } });
      await http().get(publica.url).expect(404);
      await http().get(publica.url).set(auth(tokenOrg)).expect(404);
      await http().get(publica.url).set(auth(tokenForn)).expect(200);
      await http().get(`/fornecedores/${perfilId}`).set(auth(tokenOrg)).expect(404);

      await prisma.perfilFornecedor.update({ where: { id: perfilId }, data: { statusAprovacao: 'APROVADO' } });
      await http().get(publica.url).expect(200);
      await prisma.usuario.updateMany({ where: { email: 'flor@teste.com' }, data: { bloqueadoEm: new Date() } });
      await http().get(publica.url).expect(404);
    });

    it('nome com ../, extensão errada, sem UUID ou inexistente: 404', async () => {
      const nomes = ['..%2F..%2Fpackage.json', '../package.json', 'foto.jpg', 'foto.webp', 'index.html', `${publica.url.split('/').pop()}%2F..%2Fx`, '123e4567-e89b-12d3-a456-426614174000.webp', `${publica.url.split('/').pop()}.svg`, '%2e%2e%2f%2e%2e%2fetc%2fpasswd'];
      for (const nome of nomes) {
        const r = await http().get(`/arquivos/portfolio/${nome}`);
        expect([404, 400]).toContain(r.status);
        expect(r.headers['content-type'] ?? '').not.toContain('image/');
      }
    });

    it('token inválido vale como anônimo (foto pública abre, pendente não)', async () => {
      await http().get(publica.url).set(auth('token-invalido')).expect(200);
      await http().get(pendente.url).set(auth('token-invalido')).expect(404);
    });
  });
});
