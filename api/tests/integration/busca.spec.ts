import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Busca global (Integração HTTP)', () => {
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

  async function entrar(perfil: 'ORGANIZADOR' | 'FORNECEDOR', nome: string, email: string) {
    const r = await cadastrarUsuario(app, { nome, email, perfil });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  }

  async function montarCenario() {
    const orgA = await entrar('ORGANIZADOR', 'Ana Organizadora', 'ana@busca.teste');
    const orgB = await entrar('ORGANIZADOR', 'Beto Organizador', 'beto@busca.teste');
    const fornA = await entrar('FORNECEDOR', 'Dono Buffet', 'buffet@busca.teste');
    const fornB = await entrar('FORNECEDOR', 'Dono Rival', 'rival@busca.teste');
    const municipio = await prisma.municipio.findFirstOrThrow();
    const base = { descricao: 'Descrição da loja de teste', municipioId: municipio.codigoIbge, cidade: municipio.nome, uf: municipio.uf };
    const perfilA = await prisma.perfilFornecedor.create({ data: { ...base, usuarioId: fornA.id, nomeComercial: 'Buffet Sabor Total', statusAprovacao: 'APROVADO' } });
    const perfilB = await prisma.perfilFornecedor.create({ data: { ...base, usuarioId: fornB.id, nomeComercial: 'Sabor Pendente', statusAprovacao: 'PENDENTE' } });
    const eventoA = await prisma.evento.create({ data: { organizadorId: orgA.id, nome: 'Festa Sabor da Ana', data: new Date(Date.now() + 864e5 * 30) } });
    await prisma.evento.create({ data: { organizadorId: orgB.id, nome: 'Festa Sabor do Beto', data: new Date(Date.now() + 864e5 * 30) } });
    const solicitacao = await prisma.solicitacao.create({ data: { eventoId: eventoA.id, perfilFornecedorId: perfilA.id, mensagem: 'Olá, quero um orçamento' } });
    return { orgA, orgB, fornA, fornB, perfilA, perfilB, eventoA, solicitacao };
  }

  const buscar = (token: string, q: string) => request(app.getHttpServer()).get('/busca').query({ q }).set('Authorization', `Bearer ${token}`);

  it('exige login', async () => {
    await request(app.getHttpServer()).get('/busca').query({ q: 'sabor' }).expect(401);
  });

  it('valida o tamanho de q (2 a 60) e ignora curingas', async () => {
    const { orgA } = await montarCenario();
    await buscar(orgA.token, 'a').expect(400);
    await buscar(orgA.token, 'x'.repeat(61)).expect(400);
    await buscar(orgA.token, '%%').expect(400);
    await request(app.getHttpServer()).get('/busca').set('Authorization', `Bearer ${orgA.token}`).expect(400);
  });

  it('organizador vê fornecedores aprovados e só os próprios eventos e pedidos', async () => {
    const { orgA, eventoA, perfilA, solicitacao } = await montarCenario();
    const r = await buscar(orgA.token, 'sabor').expect(200);
    expect(r.body.fornecedores.map((f: { id: string }) => f.id)).toEqual([perfilA.id]);
    expect(r.body.eventos.map((e: { id: string }) => e.id)).toEqual([eventoA.id]);
    expect(r.body.pedidos.map((p: { id: string }) => p.id)).toEqual([solicitacao.id]);
    expect(r.body.conversas).toEqual([]); // ainda sem mensagens
    expect(r.body.agora).toEqual([]);
  });

  it('outro organizador não enxerga eventos nem pedidos alheios (IDOR)', async () => {
    const { orgB, eventoA, solicitacao } = await montarCenario();
    const r = await buscar(orgB.token, 'sabor').expect(200);
    expect(JSON.stringify(r.body)).not.toContain(eventoA.id);
    expect(JSON.stringify(r.body)).not.toContain(solicitacao.id);
    expect(r.body.eventos).toHaveLength(1);
    expect(r.body.pedidos).toEqual([]);
  });

  it('conversa só aparece depois da primeira mensagem', async () => {
    const { orgA, fornA, solicitacao } = await montarCenario();
    await prisma.mensagem.create({ data: { solicitacaoId: solicitacao.id, autorId: orgA.id, texto: 'Oi!' } });
    const r = await buscar(orgA.token, 'sabor').expect(200);
    expect(r.body.conversas.map((c: { id: string }) => c.id)).toEqual([solicitacao.id]);
    const f = await buscar(fornA.token, 'sabor').expect(200);
    expect(f.body.conversas.map((c: { id: string }) => c.id)).toEqual([solicitacao.id]);
  });

  it('fornecedor só vê os próprios pedidos e nenhum fornecedor ou evento', async () => {
    const { fornA, fornB, solicitacao } = await montarCenario();
    const a = await buscar(fornA.token, 'sabor').expect(200);
    expect(a.body.pedidos.map((p: { id: string }) => p.id)).toEqual([solicitacao.id]);
    expect(a.body.fornecedores).toEqual([]);
    expect(a.body.eventos).toEqual([]);
    const b = await buscar(fornB.token, 'sabor').expect(200);
    expect(b.body.pedidos).toEqual([]);
  });

  it('limita a 5 resultados por grupo', async () => {
    const { orgA } = await montarCenario();
    for (let i = 0; i < 8; i++) await prisma.evento.create({ data: { organizadorId: orgA.id, nome: `Churrasco ${i}`, data: new Date(Date.now() + 864e5) } });
    const r = await buscar(orgA.token, 'churrasco').expect(200);
    expect(r.body.eventos).toHaveLength(5);
  });
});
