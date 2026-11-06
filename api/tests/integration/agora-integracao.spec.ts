import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Prisma } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Integração final do Combina Agora (correções da f8-08)', () => {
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

  async function base() {
    const f = await cadastrarUsuario(app, { nome: 'Dono', email: 'dono@integra.teste', perfil: 'FORNECEDOR' });
    const c = await cadastrarUsuario(app, { nome: 'Cliente', email: 'cli@integra.teste', perfil: 'ORGANIZADOR' });
    const mun = await prisma.municipio.findFirstOrThrow();
    const bairro = await prisma.bairro.create({ data: { municipioId: mun.codigoIbge, nome: 'Centro', nomeBusca: 'centro', latitude: -23.55, longitude: -46.63 } });
    const perfil = await prisma.perfilFornecedor.create({
      data: { usuarioId: f.body.usuario.id, nomeComercial: 'Loja Integra', descricao: 'x', municipioId: mun.codigoIbge, cidade: mun.nome, uf: mun.uf, bairroId: bairro.id, statusAprovacao: 'APROVADO' },
    });
    const forn = f.body.accessToken as string;
    const cli = c.body.accessToken as string;
    await http().put('/agora/fornecedor/disponibilidade').set(com(forn)).send({ aberto: true, raioKm: 10, capacidadePedidosSimultaneos: 5, entrega: false, retirada: true, taxaEntrega: 0 }).expect(200);
    return { forn, cli, clienteId: c.body.usuario.id as string, perfil, bairro, mun };
  }

  it('GET /agora/chamados/:id devolve 200 com o município do bairro e o link do atendimento aponta para /agora/pedidos', async () => {
    const { forn, cli, perfil, bairro } = await base();
    const outro = await cadastrarUsuario(app, { nome: 'Dono 2', email: 'dono2@integra.teste', perfil: 'FORNECEDOR' });
    const p2 = await prisma.perfilFornecedor.create({
      data: { usuarioId: outro.body.usuario.id, nomeComercial: 'Loja Dois', descricao: 'x', municipioId: bairro.municipioId, cidade: 'X', uf: 'GO', bairroId: bairro.id, statusAprovacao: 'APROVADO' },
    });
    await http().put('/agora/fornecedor/disponibilidade').set(com(outro.body.accessToken)).send({ aberto: true, raioKm: 10, capacidadePedidosSimultaneos: 5, entrega: false, retirada: true, taxaEntrega: 0 }).expect(200);

    const criado = await http().post('/agora/chamados').set(com(cli)).send({ texto: 'Pizza para 6 pessoas agora', categorias: ['COMIDA'], numeroPessoas: 6, bairroId: bairro.id, fornecedorIds: [perfil.id, p2.id] }).expect(201);
    const r = await http().get(`/agora/chamados/${criado.body.id}`).set(com(cli)).expect(200);
    expect(r.body.bairro.municipio).toMatchObject({ uf: expect.any(String), nome: expect.any(String) });

    await http().post(`/agora/fornecedor/chamados/${criado.body.id}/responder`).set(com(forn)).send({ valor: 80 }).expect(200);
    // a notificação é enviada sem esperar (fire-and-forget): aguarda ela aparecer
    let notif = await prisma.notificacao.findFirst({ where: { tipo: 'AGORA_CHAMADO_ATENDIDO' } });
    for (let i = 0; i < 20 && !notif; i++) {
      await new Promise((r) => setTimeout(r, 100));
      notif = await prisma.notificacao.findFirst({ where: { tipo: 'AGORA_CHAMADO_ATENDIDO' } });
    }
    expect(notif).not.toBeNull();
    expect(notif?.link).toMatch(/^\/agora\/pedidos\/[0-9a-f-]{36}$/);
  });

  it('cardápio: uma rota só, { fornecedor, itens } com agregados e ordenação', async () => {
    const { forn, perfil } = await base();
    await http().post('/agora/fornecedor/itens').set(com(forn)).send({ nome: 'Pizza', preco: 50, unidade: 'un', categoria: 'COMIDA', tempoPreparoMin: 20 }).expect(201);
    const r = await http().get(`/agora/fornecedores/${perfil.id}/cardapio`).query({ ordenacao: 'mais_bem_avaliados' }).expect(200);
    expect(r.body.fornecedor.id).toBe(perfil.id);
    expect(r.body.itens).toHaveLength(1);
    expect(r.body.itens[0]).toMatchObject({ nome: 'Pizza', preco: '50.00', totalAvaliacoes: 0 });
    expect(r.body.itens[0]).toHaveProperty('notaMedia');
  });

  it('avaliação de itens da contratação só aceita o serviço/pacote da solicitação que virou contratação', async () => {
    const { cli, clienteId, perfil, mun } = await base();
    const contratado = await prisma.servico.create({ data: { perfilFornecedorId: perfil.id, categoria: 'BUFFET', titulo: 'Buffet completo', descricao: 'x' } });
    const outroServico = await prisma.servico.create({ data: { perfilFornecedorId: perfil.id, categoria: 'DECORACAO', titulo: 'Decoração', descricao: 'x' } });
    const pacoteDaSolicitacao = await prisma.pacote.create({ data: { perfilFornecedorId: perfil.id, nome: 'Pacote A', descricao: 'x', precoAPartirDe: new Prisma.Decimal(1000) } });
    const outroPacote = await prisma.pacote.create({ data: { perfilFornecedorId: perfil.id, nome: 'Pacote B', descricao: 'x', precoAPartirDe: new Prisma.Decimal(2000) } });
    const evento = await prisma.evento.create({ data: { organizadorId: clienteId, nome: 'Festa passada', data: new Date(Date.now() - 3 * 864e5), municipioId: mun.codigoIbge } });
    const solicitacao = await prisma.solicitacao.create({ data: { eventoId: evento.id, perfilFornecedorId: perfil.id, servicoId: contratado.id, pacoteId: pacoteDaSolicitacao.id, mensagem: 'x', status: 'CONTRATADA' } });
    const proposta = await prisma.proposta.create({ data: { solicitacaoId: solicitacao.id, valor: new Prisma.Decimal(1000), descricao: 'x', validaAte: new Date(Date.now() + 864e5), status: 'ACEITA' } });
    const contratacao = await prisma.contratacao.create({ data: { propostaId: proposta.id, eventoId: evento.id, perfilFornecedorId: perfil.id, valor: new Prisma.Decimal(1000), status: 'ATIVA' } });

    const avaliar = (alvoId: string) => http().post(`/contratacoes/${contratacao.id}/avaliar-itens`).set(com(cli)).send({ itens: [{ alvoId, nota: 5 }] });
    await avaliar(outroServico.id).expect(400);
    await avaliar(outroPacote.id).expect(400);
    await avaliar(contratado.id).expect(200);
    await avaliar(pacoteDaSolicitacao.id).expect(200);
    expect(await prisma.avaliacaoItem.count()).toBe(2);
  });
});
