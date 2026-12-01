import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Revisão de segurança da leva f8/f9 (f9-15)', () => {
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

  async function loja(rotulo: string, status: 'APROVADO' | 'PENDENTE' = 'APROVADO') {
    const f = await cadastrarUsuario(app, { nome: `Dono ${rotulo}`, email: `dono-${rotulo}@seg.teste`, perfil: 'FORNECEDOR' });
    const mun = await prisma.municipio.findFirstOrThrow();
    const perfil = await prisma.perfilFornecedor.create({
      data: { usuarioId: f.body.usuario.id, nomeComercial: `Loja ${rotulo}`, descricao: 'x', municipioId: mun.codigoIbge, cidade: mun.nome, uf: mun.uf, statusAprovacao: status },
    });
    const token = f.body.accessToken as string;
    if (status !== 'APROVADO') return { token, usuarioId: f.body.usuario.id as string, perfilId: perfil.id, itemId: '' };
    await http().put('/agora/fornecedor/disponibilidade').set(com(token)).send({ aberto: true, raioKm: 10, capacidadePedidosSimultaneos: 5, entrega: true, retirada: true, taxaEntrega: 3 }).expect(200);
    const item = await http().post('/agora/fornecedor/itens').set(com(token)).send({ nome: 'Pizza', preco: 40, unidade: 'un', categoria: 'COMIDA', tempoPreparoMin: 20, estoqueDia: 20 }).expect(201);
    return { token, usuarioId: f.body.usuario.id as string, perfilId: perfil.id, itemId: item.body.id as string };
  }

  async function cliente(rotulo: string) {
    const c = await cadastrarUsuario(app, { nome: `Cliente ${rotulo}`, email: `cli-${rotulo}@seg.teste`, perfil: 'ORGANIZADOR' });
    await prisma.usuario.update({ where: { id: c.body.usuario.id }, data: { telefone: '(11) 98765-4321' } });
    return { token: c.body.accessToken as string, id: c.body.usuario.id as string };
  }

  it('o fornecedor só recebe endereço e telefone do cliente depois de aceitar; e-mail nunca; o cliente não vê o usuário do fornecedor', async () => {
    const l = await loja('a');
    const c = await cliente('a');
    const ped = await http().post('/agora/pedidos').set(com(c.token)).send({ perfilFornecedorId: l.perfilId, itens: [{ itemId: l.itemId, quantidade: 1 }], modo: 'ENTREGA', endereco: 'Rua Secreta, 123' }).expect(201);

    // Antes de aceitar: só o nome.
    const fila = await http().get('/agora/fornecedor/pedidos').set(com(l.token)).expect(200);
    const antes = fila.body.find((p: { id: string }) => p.id === ped.body.id);
    expect(antes.endereco).toBeNull();
    expect(antes.cliente).toEqual({ id: c.id, nome: 'Cliente a' });
    const leitura = await http().get(`/agora/pedidos/${ped.body.id}`).set(com(l.token)).expect(200);
    expect(JSON.stringify(leitura.body)).not.toContain('Rua Secreta');
    expect(JSON.stringify(leitura.body)).not.toContain('98765');
    expect(JSON.stringify(leitura.body)).not.toContain('cli-a@seg.teste');

    // Depois de aceitar: endereço e telefone para entregar; e-mail continua fora.
    await http().post(`/agora/fornecedor/pedidos/${ped.body.id}/aceitar`).set(com(l.token)).expect((r) => expect(r.status).toBeLessThan(300));
    const depois = await http().get(`/agora/pedidos/${ped.body.id}`).set(com(l.token)).expect(200);
    expect(depois.body.endereco).toBe('Rua Secreta, 123');
    expect(depois.body.cliente.telefone).toBe('(11) 98765-4321');
    expect(JSON.stringify(depois.body)).not.toContain('cli-a@seg.teste');

    // O cliente não recebe o id de conta do fornecedor.
    const doCliente = await http().get(`/agora/pedidos/${ped.body.id}`).set(com(c.token)).expect(200);
    expect(JSON.stringify(doCliente.body)).not.toContain(l.usuarioId);
    // Outro cliente não lê o pedido (IDOR).
    const outro = await cliente('b');
    await http().get(`/agora/pedidos/${ped.body.id}`).set(com(outro.token)).expect(404);
  });

  it('o cardápio público não existe para loja que ainda não foi aprovada', async () => {
    const pendente = await loja('pend', 'PENDENTE');
    await http().get(`/agora/fornecedores/${pendente.perfilId}/cardapio`).expect(404);
    const aprovada = await loja('ok');
    await http().get(`/agora/fornecedores/${aprovada.perfilId}/cardapio`).expect(200);
  });

  it('chamado: o id de conta dos fornecedores não sai, e o fornecedor só vê o pedido gerado para a própria loja', async () => {
    const l1 = await loja('c1');
    const l2 = await loja('c2');
    const c = await cliente('ch');
    const criado = await http().post('/agora/chamados').set(com(c.token)).send({ texto: 'Pizza para 6 pessoas agora', categorias: ['COMIDA'], numeroPessoas: 6, fornecedorIds: [l1.perfilId, l2.perfilId] }).expect(201);
    const doCliente = await http().get(`/agora/chamados/${criado.body.id}`).set(com(c.token)).expect(200);
    expect(JSON.stringify(doCliente.body)).not.toContain(l1.usuarioId);
    expect(JSON.stringify(doCliente.body)).not.toContain(l2.usuarioId);
    await http().post(`/agora/fornecedor/chamados/${criado.body.id}/responder`).set(com(l1.token)).send({ valor: 90 }).expect(200);
    const visaoL2 = await http().get(`/agora/chamados/${criado.body.id}`).set(com(l2.token)).expect(200);
    expect(visaoL2.body.pedidosGerados).toEqual([]);
    expect(visaoL2.body.respostas.every((r: { perfilFornecedor: { id: string } }) => r.perfilFornecedor.id === l2.perfilId)).toBe(true);
    // quem não foi chamado não vê nada
    const l3 = await loja('c3');
    await http().get(`/agora/chamados/${criado.body.id}`).set(com(l3.token)).expect(404);
  });

  it('galera: só vota em opção que existe no grupo, e o grupo tem teto de participantes', async () => {
    const l = await loja('g');
    const c = await cliente('g');
    const grupo = await http().post('/agora/grupos').set(com(c.token)).send({ titulo: 'Galera', prazoVotacaoMin: 30 }).expect(201);
    expect(grupo.body.codigo).toMatch(/^[0-9a-f]{32}$/);
    const entrada = await http().post(`/agora/convite/${grupo.body.codigo}/entrar`).send({ apelido: 'Zeca' }).expect(201);
    // sem opções no grupo, nenhum voto vale (antes gravava qualquer id)
    await http().post(`/agora/convite/${grupo.body.codigo}/voto`).set('X-Participante', entrada.body.tokenParticipante).send({ opcao: l.perfilId }).expect(400);

    // teto de participantes (a entrada é pública)
    const g = await prisma.grupoAgora.findFirstOrThrow({ where: { codigo: grupo.body.codigo } });
    await prisma.participanteGrupoAgora.createMany({ data: Array.from({ length: 99 }, (_, i) => ({ grupoId: g.id, apelido: `p${i}`, tokenHash: `hash-${i}` })) });
    await http().post(`/agora/convite/${grupo.body.codigo}/entrar`).send({ apelido: 'Excedente' }).expect(409);
  });

  it('convite do evento: código novo de 128 bits, e os antigos de 12 caracteres continuam valendo', async () => {
    const c = await cliente('ev');
    const evento = await prisma.evento.create({ data: { organizadorId: c.id, nome: 'Festa', data: new Date(Date.now() + 30 * 864e5) } });
    const convidado = await http().post(`/eventos/${evento.id}/convidados`).set(com(c.token)).send({ nome: 'Maria Convidada' }).expect(201);
    await http().post(`/eventos/${evento.id}/convidados/${convidado.body.id}/link`).set(com(c.token)).expect((r) => expect(r.status).toBeLessThan(300));
    const gerado = await prisma.evento.findUniqueOrThrow({ where: { id: evento.id } });
    expect(gerado.conviteCodigo).toMatch(/^[A-Za-z0-9_-]{22}$/);
    await http().get(`/publico/convites/${gerado.conviteCodigo}`).expect(200);
    await prisma.evento.update({ where: { id: evento.id }, data: { conviteCodigo: 'abcDEF123456' } });
    await http().get('/publico/convites/abcDEF123456').expect(200);
    await http().get('/publico/convites/curto').expect(404);
  });

  it('cupom privado: a mesma mensagem para inexistente e para cupom de outra loja', async () => {
    const a = await loja('cp1');
    const b = await loja('cp2');
    const c = await cliente('cp');
    await http().post('/cupons/fornecedor').set(com(a.token)).send({ codigo: 'SECRETO10', tipo: 'PERCENTUAL', valor: '10', escopo: 'AGORA' }).expect(201);
    const x = await http().post('/cupons/validar').set(com(c.token)).send({ codigo: 'NAOEXISTE', contexto: 'AGORA', perfilFornecedorId: b.perfilId, subtotal: '50' }).expect(404);
    const y = await http().post('/cupons/validar').set(com(c.token)).send({ codigo: 'SECRETO10', contexto: 'AGORA', perfilFornecedorId: b.perfilId, subtotal: '50' }).expect(404);
    expect(x.body.message).toBe(y.body.message);
  });
});
