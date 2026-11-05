import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import sharp from 'sharp';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { ChatIoAdapter } from '../../src/modules/chat/gateway/socket-io.adapter';
import { ArmazenamentoAnexosService } from '../../src/modules/chat/service/armazenamento-anexos.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const ORIGEM = 'http://localhost:3000';

describe('Chat - Anexos (Fotos e PDF) [Integração HTTP + WebSocket]', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let armazenamento: ArmazenamentoAnexosService;
  let url: string;
  const sockets: Socket[] = [];

  let tokenOrg: string;
  let tokenOrgB: string;
  let tokenForn: string;
  let tokenFornB: string;
  let solicitacaoId: string;
  let eventoId: string;
  let usuarioOrgId: string;
  let usuarioFornId: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useWebSocketAdapter(new ChatIoAdapter(app, ORIGEM));
    await app.listen(0);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    prisma = app.get(PrismaService);
    armazenamento = app.get(ArmazenamentoAnexosService);
  });

  afterAll(async () => {
    await app?.close();
  });

  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome,
      email,
      senha: 'SenhaSegura123!',
      perfil,
      aceiteTermosVersao: '1.0',
    });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const pedirTicket = async (token: string): Promise<string> => {
    const r = await request(app.getHttpServer()).post('/chat/ticket').set(auth(token)).expect(200);
    return r.body.ticket;
  };

  const conectar = (ticket: string): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const s = io(url, { auth: { ticket }, reconnection: false, transports: ['websocket'], extraHeaders: { Origin: ORIGEM } });
      sockets.push(s);
      s.once('connect', () => resolve(s));
      s.once('connect_error', (e) => reject(e));
    });

  const conectarComo = async (token: string) => conectar(await pedirTicket(token));
  const emitir = <T>(s: Socket, evento: string, corpo: unknown): Promise<T> =>
    new Promise((resolve) => s.emit(evento, corpo, resolve));
  const aguardar = <T>(s: Socket, evento: string): Promise<T> => new Promise((resolve) => s.once(evento, resolve));

  const gerarImagemJpeg = async (largura = 800, altura = 600, exif = false) => {
    let builder = sharp({
      create: {
        width: largura,
        height: altura,
        channels: 3,
        background: { r: 100, g: 150, b: 200 },
      },
    }).jpeg();

    if (exif) {
      builder = builder.withMetadata({
        exif: {
          IFD0: {
            Artist: 'Fotografo Teste',
            Make: 'CameraTeste',
          },
        },
      });
    }
    return builder.toBuffer();
  };

  const gerarPdfValido = (conteudo = 'conteudo teste pdf') => Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Title (${conteudo}) >>\nendobj\n`);

  beforeEach(async () => {
    const org = await cadastrar('Julia Organizadora', `julia_${Date.now()}@teste.com`, 'ORGANIZADOR');
    const orgB = await cadastrar('Lucas Terceiro', `lucas_${Date.now()}@teste.com`, 'ORGANIZADOR');
    const forn = await cadastrar('Decora Festas', `decora_${Date.now()}@teste.com`, 'FORNECEDOR');
    const fornB = await cadastrar('Outro Fornecedor', `outro_${Date.now()}@teste.com`, 'FORNECEDOR');
    tokenOrg = org.token;
    tokenOrgB = orgB.token;
    tokenForn = forn.token;
    tokenFornB = fornB.token;
    usuarioOrgId = org.id;
    usuarioFornId = forn.id;

    const perfil = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({ nomeComercial: 'Decorações Festas', descricao: 'Decorações para eventos', municipioId: 3509502 });
    await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });

    const evento = await request(app.getHttpServer())
      .post('/eventos')
      .set(auth(tokenOrg))
      .send({ nome: 'Aniversário 15 anos', data: new Date(Date.now() + 40 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoId = evento.body.id;

    const sol = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set(auth(tokenOrg))
      .send({ eventoId, fornecedorId: perfil.body.id, mensagem: 'Gostaria de ver o catálogo' });
    solicitacaoId = sol.body.id;
  });

  describe('Envio de mensagens com anexos', () => {
    it('envia mensagem com imagem e PDF juntos (texto opcional se houver anexo)', async () => {
      const socketForn = await conectarComo(tokenForn);
      await emitir(socketForn, 'conversa:entrar', { solicitacaoId });
      const chegandoSocket = aguardar<any>(socketForn, 'mensagem:nova');

      const imgBuffer = await gerarImagemJpeg(1200, 800);
      const pdfBuffer = gerarPdfValido('Orcamento_2026');

      const res = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imgBuffer, 'referencia.jpg')
        .attach('anexos', pdfBuffer, 'orcamento.pdf')
        .expect(201);

      expect(res.body.texto).toBeNull();
      expect(res.body.autor).toBe('ORGANIZADOR');
      expect(res.body.anexos).toHaveLength(2);

      const anexoImg = res.body.anexos.find((a: any) => a.tipo === 'IMAGEM');
      const anexoPdf = res.body.anexos.find((a: any) => a.tipo === 'PDF');

      expect(anexoImg).toBeDefined();
      expect(anexoImg.nome).toBe('referencia.jpg');
      expect(anexoImg.largura).toBe(1200);
      expect(anexoImg.altura).toBe(800);
      expect(anexoImg.tamanho).toBeGreaterThan(0);

      expect(anexoPdf).toBeDefined();
      expect(anexoPdf.nome).toBe('orcamento.pdf');
      expect(anexoPdf.largura).toBeUndefined();
      expect(anexoPdf.altura).toBeUndefined();

      // Socket também recebe a nova mensagem com anexos
      const recebidaSocket = await chegandoSocket;
      expect(recebidaSocket.id).toBe(res.body.id);
      expect(recebidaSocket.anexos).toHaveLength(2);

      // Prévia da conversa: como tem foto sem texto, exibe "📷 Foto"
      const conversas = await request(app.getHttpServer()).get('/conversas').set(auth(tokenOrg)).expect(200);
      const conv = conversas.body.dados.find((c: any) => c.solicitacaoId === solicitacaoId);
      expect(conv.ultimaMensagem.previa).toBe('📷 Foto');
    });

    it('envia mensagem contendo apenas PDF sem texto e prévia exibe "📄 Arquivo"', async () => {
      const pdfBuffer = gerarPdfValido('Contrato_Final');

      const res = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenForn))
        .attach('anexos', pdfBuffer, 'contrato.pdf')
        .expect(201);

      expect(res.body.texto).toBeNull();
      expect(res.body.anexos).toHaveLength(1);
      expect(res.body.anexos[0].tipo).toBe('PDF');

      const conversas = await request(app.getHttpServer()).get('/conversas').set(auth(tokenForn)).expect(200);
      const conv = conversas.body.dados.find((c: any) => c.solicitacaoId === solicitacaoId);
      expect(conv.ultimaMensagem.previa).toBe('📄 Arquivo');
    });

    it('aceita texto acompanhado de anexo', async () => {
      const imgBuffer = await gerarImagemJpeg(400, 300);

      const res = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .field('texto', 'Seguem as fotos da inspiração')
        .attach('anexos', imgBuffer, 'decoracao.png')
        .expect(201);

      expect(res.body.texto).toBe('Seguem as fotos da inspiração');
      expect(res.body.anexos).toHaveLength(1);

      const conversas = await request(app.getHttpServer()).get('/conversas').set(auth(tokenOrg)).expect(200);
      const conv = conversas.body.dados.find((c: any) => c.solicitacaoId === solicitacaoId);
      expect(conv.ultimaMensagem.previa).toBe('Seguem as fotos da inspiração');
    });

    it('rejeita envio sem texto e sem anexos (400)', async () => {
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .send({})
        .expect(400);

      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .field('texto', '   ')
        .expect(400);
    });

    it('rejeita envio com mais de 4 anexos (400)', async () => {
      const imgBuffer = await gerarImagemJpeg(100, 100);
      const req = request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg));

      for (let i = 1; i <= 5; i++) {
        req.attach('anexos', imgBuffer, `foto${i}.jpg`);
      }

      await req.expect(400);
    });
  });

  describe('Validação de integridade e segurança de arquivos', () => {
    it('arquivo disfarçado (extensão .jpg com conteúdo de outro tipo) retorna 400', async () => {
      const fakeJpg = Buffer.from('conteudo de texto fingindo ser jpg');

      const res = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', fakeJpg, 'virus.jpg')
        .expect(400);

      expect(res.body.message).toMatch(/não suportado|não permitido/i);
    });

    it('imagem acima de 8 MB retorna 413 (Payload Too Large)', async () => {
      const imagemGigante = Buffer.alloc(8 * 1024 * 1024 + 1024);
      imagemGigante[0] = 0xff;
      imagemGigante[1] = 0xd8;
      imagemGigante[2] = 0xff;

      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imagemGigante, 'foto_pesada.jpg')
        .expect(413);
    });

    it('PDF acima de 10 MB retorna 413 (Payload Too Large)', async () => {
      const pdfGigante = Buffer.alloc(10 * 1024 * 1024 + 1024);
      Buffer.from('%PDF-').copy(pdfGigante, 0);

      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', pdfGigante, 'catalogo_pesado.pdf')
        .expect(413);
    });

    it('remove metadados EXIF ao reprocessar imagens com sharp', async () => {
      const imgComExif = await gerarImagemJpeg(500, 500, true);

      const envio = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imgComExif, 'foto_com_exif.jpg')
        .expect(201);

      const anexoId = envio.body.anexos[0].id;

      // Baixa o anexo processado
      const download = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoId}`)
        .set(auth(tokenOrg))
        .expect(200);

      const meta = await sharp(download.body).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.format).toBe('webp');
    });
  });

  describe('Download de anexos e controle de acesso', () => {
    let anexoImagemId: string;
    let anexoPdfId: string;

    beforeEach(async () => {
      const imgBuffer = await gerarImagemJpeg(800, 600);
      const pdfBuffer = gerarPdfValido('Contrato oficial');

      const envio = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imgBuffer, 'minha_foto.png')
        .attach('anexos', pdfBuffer, 'meu_contrato.pdf')
        .expect(201);

      anexoImagemId = envio.body.anexos.find((a: any) => a.tipo === 'IMAGEM').id;
      anexoPdfId = envio.body.anexos.find((a: any) => a.tipo === 'PDF').id;
    });

    it('as duas partes da conversa conseguem baixar o arquivo e a miniatura com headers corretos', async () => {
      for (const token of [tokenOrg, tokenForn]) {
        // Imagem principal
        const resImg = await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoImagemId}`)
          .set(auth(token))
          .expect(200);

        expect(resImg.headers['content-type']).toBe('image/webp');
        expect(resImg.headers['x-content-type-options']).toBe('nosniff');
        expect(resImg.headers['content-disposition']).toContain('inline; filename="minha_foto.png"');

        // Miniatura da imagem
        const resMini = await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoImagemId}/miniatura`)
          .set(auth(token))
          .expect(200);

        expect(resMini.headers['content-type']).toBe('image/webp');
        expect(resMini.headers['x-content-type-options']).toBe('nosniff');
        expect(resMini.headers['content-disposition']).toBe('inline');

        // PDF principal: deve ser servido como attachment
        const resPdf = await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoPdfId}`)
          .set(auth(token))
          .expect(200);

        expect(resPdf.headers['content-type']).toBe('application/pdf');
        expect(resPdf.headers['x-content-type-options']).toBe('nosniff');
        expect(resPdf.headers['content-disposition']).toContain('attachment; filename="meu_contrato.pdf"');
      }
    });

    it('PDF não possui miniatura e retorna 404', async () => {
      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoPdfId}/miniatura`)
        .set(auth(tokenOrg))
        .expect(404);
    });

    it('terceiros recebem 404 ao tentar baixar qualquer anexo ou miniatura', async () => {
      for (const tokenTerceiro of [tokenOrgB, tokenFornB]) {
        await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoImagemId}`)
          .set(auth(tokenTerceiro))
          .expect(404);

        await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoImagemId}/miniatura`)
          .set(auth(tokenTerceiro))
          .expect(404);

        await request(app.getHttpServer())
          .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoPdfId}`)
          .set(auth(tokenTerceiro))
          .expect(404);
      }
    });
  });

  describe('Moderação e anexos ocultados', () => {
    it('mensagem ocultada pela moderação oculta também os anexos (404 no download e lista vazia)', async () => {
      const imgBuffer = await gerarImagemJpeg(400, 400);

      const envio = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imgBuffer, 'denunciada.jpg')
        .expect(201);

      const msgId = envio.body.id;
      const anexoId = envio.body.anexos[0].id;

      // Antes da moderação: download 200
      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoId}`)
        .set(auth(tokenOrg))
        .expect(200);

      // Moderação oculta a mensagem
      await prisma.mensagem.update({
        where: { id: msgId },
        data: { ocultadaEm: new Date() },
      });

      // Após moderação: download do anexo e da miniatura devem retornar 404
      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoId}`)
        .set(auth(tokenOrg))
        .expect(404);

      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/anexos/${anexoId}/miniatura`)
        .set(auth(tokenOrg))
        .expect(404);

      // Na listagem de mensagens, a mensagem ocultada retorna anexos vazios
      const lista = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .expect(200);

      const msgOculta = lista.body.dados.find((m: any) => m.id === msgId);
      expect(msgOculta.ocultada).toBe(true);
      expect(msgOculta.texto).toBeNull();
      expect(msgOculta.anexos).toEqual([]);
    });
  });

  describe('Exclusão de conta (LGPD)', () => {
    it('exclusão de conta pelo titular apaga fisicamente os arquivos de anexos enviados por ele', async () => {
      const imgBuffer = await gerarImagemJpeg(500, 500);

      const envio = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .attach('anexos', imgBuffer, 'anexo_lgpd.jpg')
        .expect(201);

      const anexoId = envio.body.anexos[0].id;

      // Obtém o nome físico do arquivo gravado em disco
      const anexoBanco = await prisma.anexoMensagem.findUnique({ where: { id: anexoId } });
      expect(anexoBanco).toBeDefined();
      const caminhoArquivo = armazenamento.caminho(anexoBanco!.arquivo);
      const caminhoMiniatura = anexoBanco!.miniatura ? armazenamento.caminho(anexoBanco!.miniatura) : null;

      expect(existsSync(caminhoArquivo)).toBe(true);
      if (caminhoMiniatura) expect(existsSync(caminhoMiniatura)).toBe(true);

      // Titular exclui sua conta
      await request(app.getHttpServer())
        .post('/conta/excluir')
        .set(auth(tokenOrg))
        .send({ senha: 'SenhaSegura123!' })
        .expect(200);

      // Arquivos físicos foram apagados do disco
      expect(existsSync(caminhoArquivo)).toBe(false);
      if (caminhoMiniatura) expect(existsSync(caminhoMiniatura)).toBe(false);

      // Registro do anexo não existe mais no banco
      const anexoAposExclusao = await prisma.anexoMensagem.findUnique({ where: { id: anexoId } });
      expect(anexoAposExclusao).toBeNull();
    });
  });

  describe('Throttle de envio de anexos', () => {
    it('limita o envio de anexos a no máximo 20 por minuto por usuário (429)', async () => {
      const imgBuffer = await gerarImagemJpeg(80, 80);

      for (let i = 0; i < 20; i++) {
        await request(app.getHttpServer())
          .post(`/solicitacoes/${solicitacaoId}/mensagens`)
          .set(auth(tokenForn))
          .attach('anexos', imgBuffer, `foto_${i}.jpg`)
          .expect(201);
      }

      // 21º envio estoura o throttle de anexos
      await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenForn))
        .attach('anexos', imgBuffer, 'foto_estouro.jpg')
        .expect(429);
    });
  });
});
