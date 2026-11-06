import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Prisma } from '../../src/generated/prisma/client';
import { CuponsService } from '../../src/modules/cupons/service/cupons.service';
import { FidelidadeService } from '../../src/modules/cupons/service/fidelidade.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('Cupons do fornecedor, cartão fidelidade e indicação (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cupons: CuponsService;
  let fidelidade: FidelidadeService;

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
    cupons = app.get(CuponsService);
    fidelidade = app.get(FidelidadeService);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function entrar(perfil: 'ORGANIZADOR' | 'FORNECEDOR' | 'ADMIN', nome: string, email: string) {
    if (perfil === 'ADMIN') {
      await cadastrarUsuario(app, { nome, email, perfil: 'ORGANIZADOR' });
      await prisma.usuario.update({ where: { email }, data: { perfil: 'ADMIN' } });
      const r = await request(app.getHttpServer()).post('/auth/login').send({ email, senha: 'SenhaValida123!' });
      return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
    }
    const r = await cadastrarUsuario(app, { nome, email, perfil });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  }

  async function cenario() {
    const forn = await entrar('FORNECEDOR', 'Dono Loja', 'loja@cupom.teste');
    const outroForn = await entrar('FORNECEDOR', 'Outro Dono', 'outra@cupom.teste');
    const org = await entrar('ORGANIZADOR', 'Cliente Um', 'um@cupom.teste');
    const org2 = await entrar('ORGANIZADOR', 'Cliente Dois', 'dois@cupom.teste');
    const municipio = await prisma.municipio.findFirstOrThrow();
    const base = { descricao: 'Loja de teste', municipioId: municipio.codigoIbge, cidade: municipio.nome, uf: municipio.uf, statusAprovacao: 'APROVADO' as const, capacidadePorDia: 10 };
    const perfil = await prisma.perfilFornecedor.create({ data: { ...base, usuarioId: forn.id, nomeComercial: 'Loja do Cupom' } });
    const outroPerfil = await prisma.perfilFornecedor.create({ data: { ...base, usuarioId: outroForn.id, nomeComercial: 'Outra Loja' } });
    return { forn, outroForn, org, org2, perfil, outroPerfil };
  }

  const com = (token: string) => ({ Authorization: `Bearer ${token}` });
  const criarCupom = (token: string, corpo: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/cupons/fornecedor').set(com(token)).send({ tipo: 'PERCENTUAL', valor: '10', escopo: 'AMBOS', ...corpo });
  const validar = (token: string, corpo: Record<string, unknown>) => request(app.getHttpServer()).post('/cupons/validar').set(com(token)).send(corpo);

  it('fornecedor cria cupom (código escolhido ou gerado) e não duplica código', async () => {
    const { forn } = await cenario();
    const a = await criarCupom(forn.token, { codigo: 'bemvindo' }).expect(201);
    expect(a.body.codigo).toBe('BEMVINDO');
    const b = await criarCupom(forn.token, {}).expect(201);
    expect(b.body.codigo).toMatch(/^[A-Z0-9]{8}$/);
    await criarCupom(forn.token, { codigo: 'BEMVINDO' }).expect(409);
    await criarCupom(forn.token, { codigo: 'a!' }).expect(400);
    await criarCupom(forn.token, { tipo: 'PERCENTUAL', valor: '95' }).expect(400);
  });

  it('rejeita campos fora da lista (mass assignment) e perfis errados', async () => {
    const { forn, org } = await cenario();
    await criarCupom(forn.token, { usosTotais: 0 }).expect(400);
    await criarCupom(forn.token, { perfilFornecedorId: '00000000-0000-4000-8000-000000000000' }).expect(400);
    await criarCupom(org.token, {}).expect(403);
    await request(app.getHttpServer()).get('/cupons/fornecedor').expect(401);
  });

  it('prévia no carrinho do Agora: calcula no servidor e dá a mesma mensagem para qualquer motivo de recusa', async () => {
    const { forn, org, perfil, outroPerfil } = await cenario();
    await criarCupom(forn.token, { codigo: 'DEZPCT', tipo: 'PERCENTUAL', valor: '10', minimoPedido: '50', escopo: 'AGORA' }).expect(201);
    await criarCupom(forn.token, { codigo: 'SOPROPOSTA', escopo: 'PROPOSTAS' }).expect(201);
    await criarCupom(forn.token, { codigo: 'FIXOCINCO', tipo: 'VALOR_FIXO', valor: '5', escopo: 'AGORA' }).expect(201);

    const ok = await validar(org.token, { codigo: 'dezpct', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '80.00' }).expect(200);
    expect(ok.body).toMatchObject({ desconto: '8.00', total: '72.00' });
    const fixo = await validar(org.token, { codigo: 'FIXOCINCO', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '20.00' }).expect(200);
    expect(fixo.body.total).toBe('15.00');

    const mensagens = new Set<string>();
    for (const corpo of [
      { codigo: 'NAOEXISTE', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '80.00' },
      { codigo: 'DEZPCT', contexto: 'AGORA', perfilFornecedorId: outroPerfil.id, subtotal: '80.00' }, // cupom de outra loja
      { codigo: 'SOPROPOSTA', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '80.00' }, // escopo errado
    ]) {
      const r = await validar(org.token, corpo).expect(404);
      mensagens.add(r.body.message);
    }
    expect(mensagens.size).toBe(1);
    await validar(org.token, { codigo: 'DEZPCT', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '30.00' }).expect(400); // abaixo do mínimo
  });

  it('cupom vencido, pausado pelo fornecedor ou desativado pelo admin vira "inválido ou expirado"', async () => {
    const { forn, org, perfil } = await cenario();
    const admin = await entrar('ADMIN', 'Admin', 'admin@cupom.teste');
    const vencido = (await criarCupom(forn.token, { codigo: 'VENCIDO', escopo: 'AGORA' }).expect(201)).body;
    await prisma.cupom.update({ where: { id: vencido.id }, data: { validoAte: new Date(Date.now() - 1000) } });
    const pausado = (await criarCupom(forn.token, { codigo: 'PAUSADO', escopo: 'AGORA' }).expect(201)).body;
    await request(app.getHttpServer()).patch(`/cupons/fornecedor/${pausado.id}`).set(com(forn.token)).send({ ativo: false }).expect(200);
    const abusivo = (await criarCupom(forn.token, { codigo: 'ABUSIVO', escopo: 'AGORA' }).expect(201)).body;
    await validar(org.token, { codigo: 'ABUSIVO', contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '80' }).expect(200);

    await request(app.getHttpServer()).post(`/cupons/admin/${abusivo.id}/desativar`).set(com(forn.token)).expect(404);
    await request(app.getHttpServer()).post(`/admin/cupons/${abusivo.id}/desativar`).set(com(forn.token)).expect(403);
    await request(app.getHttpServer()).post(`/admin/cupons/${abusivo.id}/desativar`).set(com(admin.token)).expect(200);
    const lista = await request(app.getHttpServer()).get('/admin/cupons').set(com(admin.token)).expect(200);
    expect(lista.body.dados.find((c: { codigo: string }) => c.codigo === 'ABUSIVO')).toMatchObject({ ativo: false, desativadoPeloAdmin: true, fornecedor: 'Loja do Cupom' });
    // o fornecedor não consegue reativar o que o admin desativou
    await request(app.getHttpServer()).patch(`/cupons/fornecedor/${abusivo.id}`).set(com(forn.token)).send({ ativo: true }).expect(403);

    for (const codigo of ['VENCIDO', 'PAUSADO', 'ABUSIVO']) {
      const r = await validar(org.token, { codigo, contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '80' }).expect(404);
      expect(r.body.message).toBe('Cupom inválido ou expirado.');
    }
  });

  it('CONCORRÊNCIA: o limite total nunca é ultrapassado com compras ao mesmo tempo', async () => {
    const { forn, org, perfil } = await cenario();
    const c = (await criarCupom(forn.token, { codigo: 'SODOIS', escopo: 'AGORA', limiteTotal: 2 }).expect(201)).body;
    const clientes = await Promise.all(Array.from({ length: 6 }, (_, i) => entrar('ORGANIZADOR', `Cliente ${i}`, `c${i}@cupom.teste`)));
    const resultados = await Promise.allSettled(
      clientes.map((u) => prisma.$transaction((tx) => cupons.consumir(tx, u.id, { codigo: 'SODOIS', contexto: 'AGORA', perfilFornecedorId: perfil.id, base: new Prisma.Decimal(100) }))),
    );
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    const depois = await prisma.cupom.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois.usosTotais).toBe(2);
    expect(await prisma.usoCupom.count({ where: { cupomId: c.id } })).toBe(2);
    void org;
  });

  it('CONCORRÊNCIA: o limite por cliente vale mesmo com a mesma pessoa comprando em paralelo', async () => {
    const { forn, org, perfil } = await cenario();
    const c = (await criarCupom(forn.token, { codigo: 'UMPORPESSOA', escopo: 'AGORA', limitePorCliente: 1 }).expect(201)).body;
    const resultados = await Promise.allSettled(
      Array.from({ length: 5 }, () => prisma.$transaction((tx) => cupons.consumir(tx, org.id, { codigo: 'UMPORPESSOA', contexto: 'AGORA', perfilFornecedorId: perfil.id, base: new Prisma.Decimal(100) }))),
    );
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.usoCupom.count({ where: { cupomId: c.id, usuarioId: org.id } })).toBe(1);
  });

  it('aceite de proposta com cupom: o desconto sai do valor da contratação e o uso fica registrado', async () => {
    const { forn, org, perfil } = await cenario();
    await criarCupom(forn.token, { codigo: 'CONTRATA10', tipo: 'PERCENTUAL', valor: '10', escopo: 'PROPOSTAS', limiteTotal: 1 }).expect(201);
    const criarProposta = async () => {
      const evento = await prisma.evento.create({ data: { organizadorId: org.id, nome: `Festa ${Math.random()}`, data: new Date(Date.now() + 90 * 864e5) } });
      const s = await prisma.solicitacao.create({ data: { eventoId: evento.id, perfilFornecedorId: perfil.id, mensagem: 'Orçamento' } });
      return prisma.proposta.create({ data: { solicitacaoId: s.id, valor: new Prisma.Decimal(1000), valorSinal: new Prisma.Decimal(400), saldoRestante: new Prisma.Decimal(600), descricao: 'Pacote', validaAte: new Date(Date.now() + 7 * 864e5) } });
    };
    const p1 = await criarProposta();
    const previa = await validar(org.token, { codigo: 'CONTRATA10', contexto: 'PROPOSTAS', propostaId: p1.id }).expect(200);
    expect(previa.body).toMatchObject({ desconto: '100.00', total: '900.00' });
    const r = await request(app.getHttpServer()).post(`/propostas/${p1.id}/aceitar`).set(com(org.token)).send({ codigoCupom: 'contrata10' }).expect(200);
    expect(r.body.valor).toBe('900');
    const contr = await prisma.contratacao.findFirstOrThrow({ where: { propostaId: p1.id } });
    expect(contr.valor.toFixed(2)).toBe('900.00');
    expect(contr.valorSinal.add(contr.saldoRestante).toFixed(2)).toBe('900.00');
    expect(await prisma.usoCupom.count({ where: { propostaId: p1.id } })).toBe(1);

    // limite total (1) esgotado: a próxima proposta não aceita com esse cupom, e nada muda nela
    const p2 = await criarProposta();
    await request(app.getHttpServer()).post(`/propostas/${p2.id}/aceitar`).set(com(org.token)).send({ codigoCupom: 'CONTRATA10' }).expect(404);
    expect((await prisma.proposta.findUniqueOrThrow({ where: { id: p2.id } })).status).toBe('ENVIADA');
    // aceite sem cupom continua igual
    const sem = await request(app.getHttpServer()).post(`/propostas/${p2.id}/aceitar`).set(com(org.token)).send({}).expect(200);
    expect(sem.body.valor).toBe('1000');
  });

  it('outro cliente não prevê desconto sobre proposta alheia (IDOR)', async () => {
    const { forn, org, org2, perfil } = await cenario();
    await criarCupom(forn.token, { codigo: 'IDOR', escopo: 'PROPOSTAS' }).expect(201);
    const evento = await prisma.evento.create({ data: { organizadorId: org.id, nome: 'Festa', data: new Date(Date.now() + 90 * 864e5) } });
    const s = await prisma.solicitacao.create({ data: { eventoId: evento.id, perfilFornecedorId: perfil.id, mensagem: 'x' } });
    const p = await prisma.proposta.create({ data: { solicitacaoId: s.id, valor: new Prisma.Decimal(500), descricao: 'x', validaAte: new Date(Date.now() + 864e5) } });
    await validar(org2.token, { codigo: 'IDOR', contexto: 'PROPOSTAS', propostaId: p.id }).expect(404);
  });

  it('cartão fidelidade: selos, prêmio e resgate único mesmo em paralelo', async () => {
    const { forn, org, perfil } = await cenario();
    const salvo = await request(app.getHttpServer()).post('/fidelidade/fornecedor').set(com(forn.token)).send({ ativo: true, pedidosNecessarios: 2, tipo: 'VALOR_FIXO', valor: '15' }).expect(200);
    expect(salvo.body.descricao).toContain('A cada 2 pedidos');
    await request(app.getHttpServer()).post('/fidelidade/fornecedor').set(com(forn.token)).send({ ativo: true, pedidosNecessarios: 1, tipo: 'VALOR_FIXO', valor: '15' }).expect(400);

    const novoPedido = (status: 'CONCLUIDO' | 'AGUARDANDO') =>
      prisma.pedidoAgora.create({ data: { clienteId: org.id, perfilFornecedorId: perfil.id, modo: 'RETIRADA', status, subtotal: new Prisma.Decimal(50), total: new Prisma.Decimal(50) } });
    await novoPedido('CONCLUIDO');
    const parcial = await request(app.getHttpServer()).get(`/fidelidade/fornecedores/${perfil.id}`).set(com(org.token)).expect(200);
    expect(parcial.body).toMatchObject({ selos: 1, pedidosNecessarios: 2, premioDisponivel: false });
    await novoPedido('CONCLUIDO');
    const cheio = await request(app.getHttpServer()).get(`/fidelidade/fornecedores/${perfil.id}`).set(com(org.token)).expect(200);
    expect(cheio.body).toMatchObject({ selos: 2, premioDisponivel: true });

    const [a, b] = await Promise.all([novoPedido('AGUARDANDO'), novoPedido('AGUARDANDO')]);
    const tentativas = await Promise.all([a, b].map((p) => prisma.$transaction((tx) => fidelidade.resgatar(tx, org.id, perfil.id, new Prisma.Decimal(50), p.id))));
    expect(tentativas.filter((t) => t !== null)).toHaveLength(1);
    expect(tentativas.find((t) => t !== null)?.toFixed(2)).toBe('15.00');
    // os dois pedidos novos ainda não foram concluídos: o ciclo recomeça do zero (+ os 2 selos usados)
    const depois = await request(app.getHttpServer()).get(`/fidelidade/fornecedores/${perfil.id}`).set(com(org.token)).expect(200);
    expect(depois.body).toMatchObject({ premioDisponivel: false });
    // loja sem cartão
    await request(app.getHttpServer()).post('/fidelidade/fornecedor').set(com(forn.token)).send({ ativo: false, pedidosNecessarios: 2, tipo: 'VALOR_FIXO', valor: '15' }).expect(200);
    const off = await request(app.getHttpServer()).get(`/fidelidade/fornecedores/${perfil.id}`).set(com(org.token)).expect(200);
    expect(off.body).toEqual({ ativo: false });
  });

  it('indicação: o indicador ganha um cupom da plataforma quando o indicado conclui o primeiro pedido do Agora (uma vez só)', async () => {
    const { org, org2, perfil } = await cenario();
    await prisma.indicacao.create({ data: { indicadorId: org.id, indicadoId: org2.id, codigoUsado: 'ABC' } });
    expect(await cupons.concederCuponsDeIndicacao()).toBe(0); // ainda sem pedido concluído
    await prisma.pedidoAgora.create({ data: { clienteId: org2.id, perfilFornecedorId: perfil.id, modo: 'RETIRADA', status: 'CONCLUIDO', subtotal: new Prisma.Decimal(40), total: new Prisma.Decimal(40) } });
    const [x, y] = await Promise.all([cupons.concederCuponsDeIndicacao(), cupons.concederCuponsDeIndicacao()]);
    expect(x + y).toBe(1);
    expect(await cupons.concederCuponsDeIndicacao()).toBe(0);
    const meus = await request(app.getHttpServer()).get('/cupons/meus').set(com(org.token)).expect(200);
    expect(meus.body).toHaveLength(1);
    expect(meus.body[0]).toMatchObject({ tipo: 'VALOR_FIXO', valor: '10.00', escopo: 'AGORA', limiteTotal: 1 });
    // o cupom é pessoal: o indicado não consegue usá-lo
    const r = await validar(org2.token, { codigo: meus.body[0].codigo, contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '40' }).expect(404);
    expect(r.body.message).toBe('Cupom inválido ou expirado.');
    await validar(org.token, { codigo: meus.body[0].codigo, contexto: 'AGORA', perfilFornecedorId: perfil.id, subtotal: '40' }).expect(200);
  });
});
