import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AgoraCronService } from '../../src/modules/agora/service/agora-cron.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Cupom e cartão fidelidade no pedido do Combina Agora (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const modulo: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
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
  });

  const com = (t: string) => ({ Authorization: `Bearer ${t}` });
  const http = () => request(app.getHttpServer());

  async function cenario() {
    const f = await cadastrarUsuario(app, { nome: 'Dono', email: 'dono@agora-cupom.teste', perfil: 'FORNECEDOR' });
    const c = await cadastrarUsuario(app, { nome: 'Cliente', email: 'cli@agora-cupom.teste', perfil: 'ORGANIZADOR' });
    const mun = await prisma.municipio.findFirstOrThrow();
    const perfil = await prisma.perfilFornecedor.create({
      data: { usuarioId: f.body.usuario.id, nomeComercial: 'Pizzaria do Cupom', descricao: 'x', municipioId: mun.codigoIbge, cidade: mun.nome, uf: mun.uf, statusAprovacao: 'APROVADO' },
    });
    const forn = f.body.accessToken as string;
    const cli = c.body.accessToken as string;
    await http().put('/agora/fornecedor/disponibilidade').set(com(forn)).send({ aberto: true, raioKm: 10, capacidadePedidosSimultaneos: 10, entrega: false, retirada: true, taxaEntrega: 0 }).expect(200);
    const item = await http().post('/agora/fornecedor/itens').set(com(forn)).send({ nome: 'Pizza', preco: 50, unidade: 'un', categoria: 'COMIDA', tempoPreparoMin: 20, estoqueDia: 50 }).expect(201);
    return { forn, cli, clienteId: c.body.usuario.id as string, perfilId: perfil.id, itemId: item.body.id as string };
  }

  const pedir = (cli: string, perfilId: string, itemId: string, extra: Record<string, unknown> = {}, qtd = 2) =>
    http().post('/agora/pedidos').set(com(cli)).send({ perfilFornecedorId: perfilId, itens: [{ itemId, quantidade: qtd }], modo: 'RETIRADA', ...extra });

  async function criarCupom(forn: string, corpo: Record<string, unknown>) {
    return (await http().post('/cupons/fornecedor').set(com(forn)).send({ tipo: 'PERCENTUAL', valor: '10', escopo: 'AGORA', ...corpo }).expect(201)).body;
  }

  it('pedido com cupom: o total sai do servidor, o desconto fica no pedido e o uso é registrado', async () => {
    const { forn, cli, perfilId, itemId } = await cenario();
    const cupom = await criarCupom(forn, { codigo: 'DEZPORCENTO', limiteTotal: 5 });
    const r = await pedir(cli, perfilId, itemId, { codigoCupom: 'dezporcento', total: '1.00', desconto: '99' }).expect(400); // total/desconto do cliente são rejeitados (mass assignment)
    expect(JSON.stringify(r.body)).toContain('should not exist');

    const ok = await pedir(cli, perfilId, itemId, { codigoCupom: 'dezporcento' }).expect(201);
    expect(ok.body).toMatchObject({ subtotal: '100.00', desconto: '10.00', total: '90.00' });
    const pedido = await prisma.pedidoAgora.findUniqueOrThrow({ where: { id: ok.body.id } });
    expect(pedido.cupomId).toBe(cupom.id);
    expect(pedido.total.toFixed(2)).toBe('90.00');
    expect((await prisma.cupom.findUniqueOrThrow({ where: { id: cupom.id } })).usosTotais).toBe(1);
    expect(await prisma.usoCupom.count({ where: { pedidoAgoraId: ok.body.id } })).toBe(1);

    // pedido sem cupom continua igual
    const sem = await pedir(cli, perfilId, itemId, {}, 1).expect(201);
    expect(sem.body).toMatchObject({ total: '50.00', desconto: '0.00' });
  });

  it('cupom inválido derruba o pedido inteiro, sem deixar pedido pela metade', async () => {
    const { cli, perfilId, itemId } = await cenario();
    const antes = await prisma.pedidoAgora.count();
    const r = await pedir(cli, perfilId, itemId, { codigoCupom: 'NAOEXISTE' }).expect(404);
    expect(r.body.message).toBe('Cupom inválido ou expirado.');
    expect(await prisma.pedidoAgora.count()).toBe(antes);
  });

  it('recusa, cancelamento e expiração devolvem o uso do cupom', async () => {
    const { forn, cli, perfilId, itemId } = await cenario();
    const cupom = await criarCupom(forn, { codigo: 'DEVOLVE', limiteTotal: 3 });
    const usos = async () => (await prisma.cupom.findUniqueOrThrow({ where: { id: cupom.id } })).usosTotais;

    const a = await pedir(cli, perfilId, itemId, { codigoCupom: 'DEVOLVE' }).expect(201);
    expect(await usos()).toBe(1);
    await http().post(`/agora/fornecedor/pedidos/${a.body.id}/recusar`).set(com(forn)).send({ motivo: 'Sem estoque hoje' }).expect((r) => expect(r.status).toBeLessThan(300));
    expect(await usos()).toBe(0);

    const b = await pedir(cli, perfilId, itemId, { codigoCupom: 'DEVOLVE' }).expect(201);
    expect(await usos()).toBe(1);
    await http().post(`/agora/pedidos/${b.body.id}/cancelar`).set(com(cli)).send({}).expect((r) => expect(r.status).toBeLessThan(300));
    expect(await usos()).toBe(0);

    const c = await pedir(cli, perfilId, itemId, { codigoCupom: 'DEVOLVE' }).expect(201);
    expect(await usos()).toBe(1);
    await prisma.pedidoAgora.update({ where: { id: c.body.id }, data: { expiraEm: new Date(Date.now() - 1000) } });
    await app.get(AgoraCronService).verificarPedidosExpirados();
    expect(await usos()).toBe(0);
    expect(await prisma.usoCupom.count({ where: { cupomId: cupom.id } })).toBe(0);
    // o cupom voltou a valer
    await pedir(cli, perfilId, itemId, { codigoCupom: 'DEVOLVE' }).expect(201);
    expect(await usos()).toBe(1);
  });

  it('CONCORRÊNCIA: dois pedidos ao mesmo tempo com cupom de 1 uso, só um leva o desconto', async () => {
    const { forn, cli, perfilId, itemId } = await cenario();
    await criarCupom(forn, { codigo: 'SOUM', limiteTotal: 1 });
    const outro = await cadastrarUsuario(app, { nome: 'Outro', email: 'outro@agora-cupom.teste', perfil: 'ORGANIZADOR' });
    const resultados = await Promise.all([pedir(cli, perfilId, itemId, { codigoCupom: 'SOUM' }), pedir(outro.body.accessToken, perfilId, itemId, { codigoCupom: 'SOUM' })]);
    expect(resultados.map((r) => r.status).sort()).toEqual([201, 404]);
    expect(await prisma.usoCupom.count()).toBe(1);
    expect(await prisma.pedidoAgora.count()).toBe(1);
  });

  it('cartão fidelidade: pedidos concluídos viram selos, o prêmio entra sozinho no próximo pedido e volta se ele cair', async () => {
    const { forn, cli, clienteId, perfilId, itemId } = await cenario();
    await http().post('/fidelidade/fornecedor').set(com(forn)).send({ ativo: true, pedidosNecessarios: 2, tipo: 'VALOR_FIXO', valor: '15' }).expect(200);
    const concluir = async (pedidoId: string) => {
      await http().post(`/agora/fornecedor/pedidos/${pedidoId}/aceitar`).set(com(forn)).expect((r) => expect(r.status).toBeLessThan(300));
      for (let i = 0; i < 3; i++) await http().post(`/agora/fornecedor/pedidos/${pedidoId}/avancar`).set(com(forn)).expect((r) => expect(r.status).toBeLessThan(300));
      expect((await prisma.pedidoAgora.findUniqueOrThrow({ where: { id: pedidoId } })).status).toBe('CONCLUIDO');
    };
    const cartao = async () => (await http().get(`/fidelidade/fornecedores/${perfilId}`).set(com(cli)).expect(200)).body;

    for (let n = 1; n <= 2; n++) {
      const p = await pedir(cli, perfilId, itemId, {}, 1).expect(201);
      expect(p.body.descontoFidelidade).toBe('0.00');
      await concluir(p.body.id);
      expect((await cartao()).selos).toBe(n);
    }
    expect((await cartao()).premioDisponivel).toBe(true);

    const premiado = await pedir(cli, perfilId, itemId, {}, 1).expect(201);
    expect(premiado.body).toMatchObject({ subtotal: '50.00', descontoFidelidade: '15.00', total: '35.00' });
    expect((await cartao()).premioDisponivel).toBe(false);

    // recusado: o prêmio volta
    await http().post(`/agora/fornecedor/pedidos/${premiado.body.id}/recusar`).set(com(forn)).send({ motivo: 'Sem estoque hoje' }).expect((r) => expect(r.status).toBeLessThan(300));
    expect(await prisma.resgateFidelidade.count({ where: { clienteId } })).toBe(0);
    expect((await cartao()).premioDisponivel).toBe(true);

    // usa o prêmio de novo e conclui: o ciclo recomeça
    const segundo = await pedir(cli, perfilId, itemId, {}, 1).expect(201);
    expect(segundo.body.descontoFidelidade).toBe('15.00');
    await concluir(segundo.body.id);
    expect(await prisma.resgateFidelidade.count({ where: { clienteId } })).toBe(1);
  });
});
