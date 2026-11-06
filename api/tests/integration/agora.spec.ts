import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { StatusAprovacaoFornecedor, StatusPedidoAgora } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Combina Agora - Núcleo (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenClienteA: string;
  let usuarioClienteAId: string;

  let tokenClienteB: string;
  let usuarioClienteBId: string;

  let tokenFornecedorA: string;
  let usuarioFornecedorAId: string;
  let perfilFornecedorAId: string;

  let tokenFornecedorB: string;
  let usuarioFornecedorBId: string;
  let perfilFornecedorBId: string;

  let municipioCodigo: number;
  let bairroId: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: async () => ({
          totalHits: 0,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    // Busca município do seed
    const mun = await prisma.municipio.findFirst();
    if (!mun) throw new Error('Município não encontrado no seed.');
    municipioCodigo = mun.codigoIbge;

    // Cria bairro de teste
    const b = await prisma.bairro.create({
      data: {
        municipioId: municipioCodigo,
        nome: 'Centro',
        nomeBusca: 'centro',
        latitude: -23.55052,
        longitude: -46.633308,
      },
    });
    bairroId = b.id;

    // 1. Cliente A (ORGANIZADOR)
    const resCliA = await cadastrarUsuario(app, {
      nome: 'Cliente A',
      email: 'cliente.a@teste.com',
      perfil: 'ORGANIZADOR',
    });
    tokenClienteA = resCliA.body.accessToken;
    usuarioClienteAId = resCliA.body.usuario.id;

    // 2. Cliente B (ORGANIZADOR)
    const resCliB = await cadastrarUsuario(app, {
      nome: 'Cliente B',
      email: 'cliente.b@teste.com',
      perfil: 'ORGANIZADOR',
    });
    tokenClienteB = resCliB.body.accessToken;
    usuarioClienteBId = resCliB.body.usuario.id;

    // 3. Fornecedor A (FORNECEDOR)
    const resFornA = await cadastrarUsuario(app, {
      nome: 'Fornecedor A',
      email: 'fornecedor.a@teste.com',
      perfil: 'FORNECEDOR',
    });
    tokenFornecedorA = resFornA.body.accessToken;
    usuarioFornecedorAId = resFornA.body.usuario.id;

    const perfilA = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornecedorAId,
        nomeComercial: 'Pizzaria Bella Fornecedor A',
        descricao: 'Pizzas quentinhas',
        municipioId: municipioCodigo,
        cidade: mun.nome,
        uf: mun.uf,
        bairroId: b.id,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornecedorAId = perfilA.id;

    // 4. Fornecedor B (FORNECEDOR)
    const resFornB = await cadastrarUsuario(app, {
      nome: 'Fornecedor B',
      email: 'fornecedor.b@teste.com',
      perfil: 'FORNECEDOR',
    });
    tokenFornecedorB = resFornB.body.accessToken;
    usuarioFornecedorBId = resFornB.body.usuario.id;

    const perfilB = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornecedorBId,
        nomeComercial: 'Burguer Fornecedor B',
        descricao: 'Hambúrgueres artesanais',
        municipioId: municipioCodigo,
        cidade: mun.nome,
        uf: mun.uf,
        bairroId: b.id,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornecedorBId = perfilB.id;
  });

  describe('Fluxo 1: Fornecedor abre -> Cliente pede -> Aceita -> Avança -> Conclui', () => {
    it('deve executar todo o ciclo de vida do pedido com sucesso', async () => {
      // 1. Fornecedor A cadastra item
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Pizza Margherita Grande',
          descricao: 'Molho artesanal e manjericão fresco',
          preco: 55.0,
          unidade: 'pizza grande',
          categoria: 'COMIDA',
          tempoPreparoMin: 25,
          estoqueDia: 10,
        })
        .expect(201);

      const itemId = resItem.body.id;
      expect(resItem.body.nome).toBe('Pizza Margherita Grande');
      expect(resItem.body.preco).toBe('55.00');

      // 2. Fornecedor A ativa "Aberto Agora"
      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 15,
          capacidadePedidosSimultaneos: 5,
          entrega: true,
          retirada: true,
          taxaEntrega: 8.0,
          pedidoMinimo: 30.0,
        })
        .expect(200);

      // 3. Cliente consulta lista de fornecedores abertos
      const resAbertos = await request(app.getHttpServer())
        .get('/agora/abertos')
        .query({ bairroId })
        .expect(200);

      expect(resAbertos.body.length).toBeGreaterThanOrEqual(1);
      const fornNaLista = resAbertos.body.find((f: any) => f.id === perfilFornecedorAId);
      expect(fornNaLista).toBeDefined();
      expect(fornNaLista.nomeComercial).toBe('Pizzaria Bella Fornecedor A');
      expect(fornNaLista.taxaEntrega).toBe('8.00');

      // 4. Cliente consulta cardápio
      const resCardapio = await request(app.getHttpServer())
        .get(`/agora/fornecedores/${perfilFornecedorAId}/cardapio`)
        .expect(200);

      expect(resCardapio.body.fornecedor.abertoAgora).toBe(true);
      expect(resCardapio.body.itens.length).toBe(1);
      expect(resCardapio.body.itens[0].id).toBe(itemId);

      // 5. Cliente faz pedido (modo ENTREGA)
      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId, quantidade: 2 }], // 2 * 55 = 110
          modo: 'ENTREGA',
          bairroId,
          endereco: 'Av. Paulista, 1000',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;
      expect(resPedido.body.status).toBe(StatusPedidoAgora.AGUARDANDO);
      expect(resPedido.body.subtotal).toBe('110.00');
      expect(resPedido.body.taxaEntrega).toBe('8.00');
      expect(resPedido.body.total).toBe('118.00');
      expect(resPedido.body.expiraEm).toBeDefined();

      // 6. Fornecedor vê pedido na fila
      const resFila = await request(app.getHttpServer())
        .get('/agora/fornecedor/pedidos')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resFila.body.some((p: any) => p.id === pedidoId)).toBe(true);

      // 7. Fornecedor aceita pedido -> estoque passa de 10 para 8
      const resAceite = await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resAceite.body.status).toBe(StatusPedidoAgora.ACEITO);

      const itemAposAceite = await prisma.itemAgora.findUnique({ where: { id: itemId } });
      expect(itemAposAceite?.estoqueDia).toBe(8);

      // 8. Fornecedor avança para PREPARANDO
      const resPrep = await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/avancar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resPrep.body.status).toBe(StatusPedidoAgora.PREPARANDO);

      // 9. Fornecedor avança para A_CAMINHO
      const resCaminho = await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/avancar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resCaminho.body.status).toBe(StatusPedidoAgora.A_CAMINHO);

      // 10. Fornecedor avança para CONCLUIDO
      const resConcluido = await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/avancar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resConcluido.body.status).toBe(StatusPedidoAgora.CONCLUIDO);

      // 11. Cliente consulta último repetível e recebe dados do pedido
      const resUltimo = await request(app.getHttpServer())
        .get('/agora/pedidos/ultimo-repetivel')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .expect(200);

      expect(resUltimo.body).not.toBeNull();
      expect(resUltimo.body.perfilFornecedorId).toBe(perfilFornecedorAId);
      expect(resUltimo.body.itens.length).toBe(1);
      expect(resUltimo.body.itens[0].itemId).toBe(itemId);

      // 12. Fornecedor consulta resumo do dia
      const resResumo = await request(app.getHttpServer())
        .get('/agora/fornecedor/resumo')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      expect(resResumo.body.totalPedidosHoje).toBeGreaterThanOrEqual(1);
      expect(resResumo.body.pedidosConcluidosHoje).toBeGreaterThanOrEqual(1);
      expect(resResumo.body.faturamentoHoje).toBe('118.00');
    });
  });

  describe('Fluxo 2: Recusa de Pedido pelo Fornecedor', () => {
    it('deve permitir recusar com motivo e atualizar status para RECUSADO', async () => {
      // Cadastra item e abre
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Calzone Especial',
          preco: 40.0,
          categoria: 'COMIDA',
        })
        .expect(201);

      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: false,
          retirada: true,
          taxaEntrega: 0,
        })
        .expect(200);

      // Cliente pede
      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId: resItem.body.id, quantidade: 1 }],
          modo: 'RETIRADA',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;

      // Fornecedor recusa
      const resRecusa = await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/recusar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({ motivo: 'Estamos sem massa para calzone hoje.' })
        .expect(200);

      expect(resRecusa.body.status).toBe(StatusPedidoAgora.RECUSADO);
      expect(resRecusa.body.motivoRecusa).toBe('Estamos sem massa para calzone hoje.');

      // Pedido não pode mais ser aceito
      await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(400);
    });
  });

  describe('Fluxo 3: Expiração de Pedido (10 minutos)', () => {
    it('deve expirar pedido preguiçosamente e bloquear aceite', async () => {
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Bebida Refrescante',
          preco: 15.0,
          categoria: 'BEBIDA',
        })
        .expect(201);

      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: false,
          retirada: true,
          taxaEntrega: 0,
        })
        .expect(200);

      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId: resItem.body.id, quantidade: 1 }],
          modo: 'RETIRADA',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;

      // Simula passagem de tempo alterando expiraEm para 10 segundos no passado
      await prisma.pedidoAgora.update({
        where: { id: pedidoId },
        data: { expiraEm: new Date(Date.now() - 10000) },
      });

      // Leitura preguiçosa: cliente consulta seu pedido
      const resLeitura = await request(app.getHttpServer())
        .get(`/agora/pedidos/${pedidoId}`)
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .expect(200);

      expect(resLeitura.body.status).toBe(StatusPedidoAgora.EXPIRADO);

      // Fornecedor tenta aceitar e recebe 400
      await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(400);
    });
  });

  describe('Fluxo 4: Proteção IDOR (Outro Fornecedor e Outro Cliente)', () => {
    it('deve impedir que Fornecedor B opere pedidos do Fornecedor A', async () => {
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Item Secreto A',
          preco: 25.0,
          categoria: 'OUTROS',
        })
        .expect(201);

      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: false,
          retirada: true,
          taxaEntrega: 0,
        })
        .expect(200);

      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId: resItem.body.id, quantidade: 1 }],
          modo: 'RETIRADA',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;

      // Fornecedor B tenta aceitar pedido de A -> 404
      await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`)
        .set('Authorization', `Bearer ${tokenFornecedorB}`)
        .expect(404);

      // Fornecedor B tenta recusar pedido de A -> 404
      await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/recusar`)
        .set('Authorization', `Bearer ${tokenFornecedorB}`)
        .send({ motivo: 'Tentativa indevida' })
        .expect(404);

      // Fornecedor B tenta alterar item de A -> 404
      await request(app.getHttpServer())
        .patch(`/agora/fornecedor/itens/${resItem.body.id}`)
        .set('Authorization', `Bearer ${tokenFornecedorB}`)
        .send({ nome: 'Nome Alterado por B' })
        .expect(404);

      // Fornecedor B tenta excluir item de A -> 404
      await request(app.getHttpServer())
        .delete(`/agora/fornecedor/itens/${resItem.body.id}`)
        .set('Authorization', `Bearer ${tokenFornecedorB}`)
        .expect(404);
    });

    it('deve impedir que Cliente B visualize ou cancele pedidos do Cliente A', async () => {
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Item Privado A',
          preco: 20.0,
          categoria: 'COMIDA',
        })
        .expect(201);

      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: false,
          retirada: true,
          taxaEntrega: 0,
        })
        .expect(200);

      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId: resItem.body.id, quantidade: 1 }],
          modo: 'RETIRADA',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;

      // Cliente B tenta visualizar pedido do Cliente A -> 404
      await request(app.getHttpServer())
        .get(`/agora/pedidos/${pedidoId}`)
        .set('Authorization', `Bearer ${tokenClienteB}`)
        .expect(404);

      // Cliente B tenta cancelar pedido do Cliente A -> 404
      await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedidoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenClienteB}`)
        .send({ motivo: 'Tentativa de cancelamento' })
        .expect(404);
    });
  });

  describe('Fluxo 5: Cancelamento pelo Cliente e Devolução de Estoque', () => {
    it('deve devolver estoque reservado ao cancelar pedido pós-aceite', async () => {
      // 1. Cadastra item com estoque inicial 5
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Porção Limitada',
          preco: 30.0,
          categoria: 'COMIDA',
          estoqueDia: 5,
        })
        .expect(201);

      const itemId = resItem.body.id;

      await request(app.getHttpServer())
        .put('/agora/fornecedor/disponibilidade')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: false,
          retirada: true,
          taxaEntrega: 0,
        })
        .expect(200);

      // 2. Cliente pede 2 unidades
      const resPedido = await request(app.getHttpServer())
        .post('/agora/pedidos')
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({
          perfilFornecedorId: perfilFornecedorAId,
          itens: [{ itemId, quantidade: 2 }],
          modo: 'RETIRADA',
        })
        .expect(201);

      const pedidoId = resPedido.body.id;

      // 3. Fornecedor aceita pedido -> estoque deve passar para 3
      await request(app.getHttpServer())
        .post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .expect(200);

      const itemAposAceite = await prisma.itemAgora.findUnique({ where: { id: itemId } });
      expect(itemAposAceite?.estoqueDia).toBe(3);

      // 4. Cliente cancela pedido pós-aceite (em cima da hora, com motivo)
      const resCancel = await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedidoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenClienteA}`)
        .send({ motivo: 'Imprevisto, não poderei retirar.' })
        .expect(200);

      expect(resCancel.body.status).toBe(StatusPedidoAgora.CANCELADO);
      expect(resCancel.body.cancelamentoEmCimaDaHora).toBe(true);

      // 5. Estoque devolvido: volta para 5!
      const itemAposCancel = await prisma.itemAgora.findUnique({ where: { id: itemId } });
      expect(itemAposCancel?.estoqueDia).toBe(5);
    });
  });

  describe('Fluxo 6: Foto do Item e Entrega Segura de Arquivos', () => {
    it('deve processar foto, salvar em WebP seguro e permitir download do arquivo', async () => {
      const sharp = (await import('sharp')).default;
      const imagemBuffer = await sharp({
        create: {
          width: 300,
          height: 300,
          channels: 3,
          background: { r: 255, g: 100, b: 50 },
        },
      })
        .jpeg()
        .toBuffer();

      // Cadastra item
      const resItem = await request(app.getHttpServer())
        .post('/agora/fornecedor/itens')
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .send({
          nome: 'Pastel de Feira',
          preco: 12.0,
          categoria: 'COMIDA',
        })
        .expect(201);

      const itemId = resItem.body.id;

      // Envia foto
      const resFoto = await request(app.getHttpServer())
        .post(`/agora/fornecedor/itens/${itemId}/foto`)
        .set('Authorization', `Bearer ${tokenFornecedorA}`)
        .attach('arquivo', imagemBuffer, 'pastel.jpg')
        .expect(201);

      expect(resFoto.body.ok).toBe(true);
      expect(resFoto.body.fotoUrl).toMatch(/^\/arquivos\/agora\/[0-9a-f-]+\.webp$/);

      const nomeArquivo = resFoto.body.fotoUrl.split('/').pop();

      // Baixa a imagem servida
      const resDownload = await request(app.getHttpServer())
        .get(`/arquivos/agora/${nomeArquivo}`)
        .expect(200);

      expect(resDownload.headers['content-type']).toBe('image/webp');
      expect(resDownload.headers['x-content-type-options']).toBe('nosniff');
    });
  });
});
