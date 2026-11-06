import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

/** f9-14: moodboard do evento e Combina Combo (pacotes de parceiros), com foco em IDOR e regras do servidor. */
describe('Moodboard e Combina Combo (integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  let org: { token: string; id: string };
  let org2: { token: string; id: string };
  let membro: { token: string; id: string };
  const forn: Array<{ token: string; usuarioId: string; perfilId: string; servicoId: string; fotoId: string }> = [];
  let fornPendente: { token: string; perfilId: string; fotoId: string };
  let eventoId: string;
  let eventoOrg2: string;
  let fotoSemDescricao: string;

  beforeAll(async () => {
    const mod: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  async function cadastrar(nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') {
    const r = await cadastrarUsuario(app, { nome, email, perfil });
    expect(r.status).toBe(201);
    const u = await prisma.usuario.findUniqueOrThrow({ where: { email } });
    return { token: r.body.accessToken as string, id: u.id };
  }

  async function criarFornecedor(n: number, aprovado = true) {
    const u = await cadastrar(`Fornecedor ${n}`, `forn${n}@teste.com`, 'FORNECEDOR');
    const mun = await prisma.municipio.findFirstOrThrow();
    const perfil = await prisma.perfilFornecedor.create({
      data: { usuarioId: u.id, nomeComercial: `Loja ${n}`, descricao: 'Loja de teste', municipioId: mun.codigoIbge, cidade: mun.nome, uf: 'BA', statusAprovacao: aprovado ? 'APROVADO' : 'PENDENTE' },
    });
    const servico = await prisma.servico.create({ data: { perfilFornecedorId: perfil.id, categoria: 'BUFFET', titulo: `Serviço ${n}`, descricao: 'Descrição do serviço', precoBase: '1000.00' } });
    const foto = await prisma.fotoPortfolio.create({ data: { perfilFornecedorId: perfil.id, arquivo: `foto-${n}.webp`, miniatura: `mini-${n}.webp`, largura: 800, altura: 600, descricaoAlt: `Foto ${n}` } });
    return { token: u.token, usuarioId: u.id, perfilId: perfil.id, servicoId: servico.id, fotoId: foto.id };
  }

  beforeEach(async () => {
    forn.length = 0;
    org = await cadastrar('Ana Org', 'ana@teste.com', 'ORGANIZADOR');
    org2 = await cadastrar('Beto Org', 'beto@teste.com', 'ORGANIZADOR');
    membro = await cadastrar('Caio Equipe', 'caio@teste.com', 'ORGANIZADOR');
    for (const n of [1, 2, 3]) forn.push(await criarFornecedor(n));
    const p = await criarFornecedor(9, false);
    fornPendente = { token: p.token, perfilId: p.perfilId, fotoId: p.fotoId };
    fotoSemDescricao = (await prisma.fotoPortfolio.create({ data: { perfilFornecedorId: forn[0].perfilId, arquivo: 'sem.webp', miniatura: 'sem-mini.webp', largura: 10, altura: 10 } })).id;
    const daqui30 = new Date(Date.now() + 30 * 86_400_000);
    eventoId = (await prisma.evento.create({ data: { organizadorId: org.id, nome: 'Casamento da Ana', data: daqui30 } })).id;
    eventoOrg2 = (await prisma.evento.create({ data: { organizadorId: org2.id, nome: 'Festa do Beto', data: daqui30 } })).id;
    await prisma.membroEvento.create({ data: { eventoId, usuarioId: membro.id, status: 'ATIVO' } });
  });

  describe('Moodboard', () => {
    it('salva fotos públicas, ordena, anota e a equipe lê só para leitura', async () => {
      const itens = [];
      for (const f of forn) itens.push((await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: f.fotoId }).expect(201)).body);
      expect(itens.map((i) => i.url)).toEqual(['/arquivos/portfolio/foto-1.webp', '/arquivos/portfolio/foto-2.webp', '/arquivos/portfolio/foto-3.webp']);
      // Salvar de novo a mesma foto não duplica.
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: forn[0].fotoId }).expect(201);

      await http().patch(`/eventos/${eventoId}/moodboard/${itens[1].id}`).set(auth(org.token)).send({ nota: 'Amei as flores' }).expect(200);
      await http().patch(`/eventos/${eventoId}/moodboard/${itens[1].id}`).set(auth(org.token)).send({ nota: 'x'.repeat(141) }).expect(400);
      const ordenado = await http().put(`/eventos/${eventoId}/moodboard/ordem`).set(auth(org.token)).send({ itens: [itens[2].id, itens[0].id, itens[1].id] }).expect(200);
      expect(ordenado.body.itens.map((i: { id: string }) => i.id)).toEqual([itens[2].id, itens[0].id, itens[1].id]);

      const daEquipe = await http().get(`/eventos/${eventoId}/moodboard`).set(auth(membro.token)).expect(200);
      expect(daEquipe.body.podeEditar).toBe(false);
      expect(daEquipe.body.itens).toHaveLength(3);
      expect(daEquipe.body.itens[2].nota).toBe('Amei as flores');
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(membro.token)).send({ fotoId: forn[0].fotoId }).expect(404);
    });

    it('recusa foto de fornecedor não aprovado ou sem descrição e bloqueia IDOR entre organizadores', async () => {
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: fornPendente.fotoId }).expect(404);
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: fotoSemDescricao }).expect(404);
      const item = (await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: forn[0].fotoId }).expect(201)).body;
      await http().get(`/eventos/${eventoId}/moodboard`).set(auth(org2.token)).expect(404);
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org2.token)).send({ fotoId: forn[1].fotoId }).expect(404);
      await http().delete(`/eventos/${eventoId}/moodboard/${item.id}`).set(auth(org2.token)).expect(404);
      // Item de um evento usado na rota de outro evento (do próprio org2) também não passa.
      await http().patch(`/eventos/${eventoOrg2}/moodboard/${item.id}`).set(auth(org2.token)).send({ nota: 'invasão' }).expect(404);
      await http().get(`/eventos/${eventoId}/moodboard`).set(auth(forn[0].token)).expect(403);
    });

    it('anexado ao pedido: só o fornecedor daquela solicitação vê', async () => {
      await http().post(`/eventos/${eventoId}/moodboard`).set(auth(org.token)).send({ fotoId: forn[0].fotoId }).expect(201);
      const com = await http().post('/solicitacoes').set(auth(org.token)).send({ eventoId, fornecedorId: forn[1].perfilId, mensagem: 'Quero um orçamento', anexarMoodboard: true }).expect(201);
      const sem = await http().post('/solicitacoes').set(auth(org.token)).send({ eventoId, fornecedorId: forn[2].perfilId, mensagem: 'Quero um orçamento' }).expect(201);
      expect(com.body.moodboardAnexado).toBe(true);
      const visto = await http().get(`/solicitacoes/${com.body.id}/moodboard`).set(auth(forn[1].token)).expect(200);
      expect(visto.body.podeEditar).toBe(false);
      expect(visto.body.itens).toHaveLength(1);
      await http().get(`/solicitacoes/${com.body.id}/moodboard`).set(auth(forn[2].token)).expect(404);
      await http().get(`/solicitacoes/${sem.body.id}/moodboard`).set(auth(forn[2].token)).expect(404);
      await http().get(`/solicitacoes/${com.body.id}/moodboard`).set(auth(org2.token)).expect(404);
    });
  });

  describe('Combina Combo', () => {
    function criarCombo(desconto = 10) {
      return http()
        .post('/fornecedor/combos')
        .set(auth(forn[0].token))
        .send({ nome: 'Festa completa', descricao: 'Buffet, bebidas e som com desconto', descontoPercentual: desconto, servicoId: forn[0].servicoId, parceiros: [forn[1].perfilId], capaFotoId: forn[1].fotoId });
    }

    it('valida desconto e item no servidor', async () => {
      await criarCombo(4).expect(400);
      await criarCombo(21).expect(400);
      // Serviço de outra loja não pode ser o item do criador.
      await http().post('/fornecedor/combos').set(auth(forn[0].token)).send({ nome: 'Combo X', descricao: 'Descrição longa o bastante', descontoPercentual: 10, servicoId: forn[1].servicoId, parceiros: [forn[1].perfilId] }).expect(404);
      // Parceiro não aprovado não entra.
      await http().post('/fornecedor/combos').set(auth(forn[0].token)).send({ nome: 'Combo X', descricao: 'Descrição longa o bastante', descontoPercentual: 10, servicoId: forn[0].servicoId, parceiros: [fornPendente.perfilId] }).expect(404);
      // Capa de loja de fora do combo.
      await http().post('/fornecedor/combos').set(auth(forn[0].token)).send({ nome: 'Combo X', descricao: 'Descrição longa o bastante', descontoPercentual: 10, servicoId: forn[0].servicoId, parceiros: [forn[1].perfilId], capaFotoId: forn[2].fotoId }).expect(400);
    });

    it('fica no ar só depois do aceite; cliente pede e sai uma solicitação para cada parceiro', async () => {
      const combo = (await criarCombo().expect(201)).body;
      expect(combo.status).toBe('AGUARDANDO');
      expect((await http().get('/combos').expect(200)).body).toHaveLength(0);
      await http().get(`/combos/${combo.id}`).expect(404);

      // Quem não foi convidado não aceita.
      await http().post(`/fornecedor/combos/${combo.id}/aceitar`).set(auth(forn[2].token)).send({ servicoId: forn[2].servicoId }).expect(404);
      const aceito = (await http().post(`/fornecedor/combos/${combo.id}/aceitar`).set(auth(forn[1].token)).send({ servicoId: forn[1].servicoId }).expect(200)).body;
      expect(aceito.status).toBe('ATIVO');

      const publico = (await http().get(`/combos/${combo.id}`).expect(200)).body;
      expect(publico.participantes).toHaveLength(2);
      expect(publico.totalBase).toBe('2000.00');
      expect(publico.totalComDesconto).toBe('1800.00');
      expect((await http().get(`/combos?fornecedorId=${forn[1].perfilId}`).expect(200)).body).toHaveLength(1);

      const pedido = (await http().post(`/combos/${combo.id}/solicitar`).set(auth(org.token)).send({ eventoId, mensagem: 'Queremos o combo para 100 pessoas' }).expect(201)).body;
      expect(pedido.solicitacoes).toHaveLength(2);
      const solicitacoes = await prisma.solicitacao.findMany({ where: { comboId: combo.id } });
      expect(solicitacoes.map((s) => s.perfilFornecedorId).sort()).toEqual([forn[0].perfilId, forn[1].perfilId].sort());

      // Pedir de novo enquanto há pedido em andamento: conflito, sem criar nada pela metade.
      await http().post(`/combos/${combo.id}/solicitar`).set(auth(org.token)).send({ eventoId, mensagem: 'De novo, por favor' }).expect(409);
      expect(await prisma.solicitacao.count({ where: { comboId: combo.id } })).toBe(2);
      // Evento de outro organizador não serve.
      await http().post(`/combos/${combo.id}/solicitar`).set(auth(org.token)).send({ eventoId: eventoOrg2, mensagem: 'Evento alheio aqui' }).expect(404);

      // A proposta do parceiro leva o desconto do combo copiado pelo servidor.
      const s = solicitacoes.find((x) => x.perfilFornecedorId === forn[1].perfilId)!;
      const proposta = await http()
        .post(`/solicitacoes/${s.id}/propostas`)
        .set(auth(forn[1].token))
        .send({ valor: '900.00', descricao: 'Proposta com o desconto do combo', validaAte: new Date(Date.now() + 7 * 86_400_000).toISOString() });
      expect(proposta.status).toBe(201);
      expect(proposta.body.descontoComboPercentual).toBe(10);
    });

    it('parceiro que sai pausa o combo e ele some da vitrine', async () => {
      const combo = (await criarCombo().expect(201)).body;
      await http().post(`/fornecedor/combos/${combo.id}/aceitar`).set(auth(forn[1].token)).send({ servicoId: forn[1].servicoId }).expect(200);
      const saiu = (await http().post(`/fornecedor/combos/${combo.id}/sair`).set(auth(forn[1].token)).expect(200)).body;
      expect(saiu.status).toBe('PAUSADO');
      await http().get(`/combos/${combo.id}`).expect(404);
      await http().post(`/combos/${combo.id}/solicitar`).set(auth(org.token)).send({ eventoId, mensagem: 'Combo pausado?' }).expect(404);
      // Só o criador convida um novo parceiro; ao aceitar, volta ao ar.
      await http().post(`/fornecedor/combos/${combo.id}/convidar`).set(auth(forn[1].token)).send({ perfilFornecedorId: forn[2].perfilId }).expect(403);
      await http().post(`/fornecedor/combos/${combo.id}/convidar`).set(auth(forn[0].token)).send({ perfilFornecedorId: forn[2].perfilId }).expect(200);
      const ativo = (await http().post(`/fornecedor/combos/${combo.id}/aceitar`).set(auth(forn[2].token)).send({ servicoId: forn[2].servicoId }).expect(200)).body;
      expect(ativo.status).toBe('ATIVO');
      const publico = (await http().get(`/combos/${combo.id}`).expect(200)).body;
      expect(publico.participantes.map((p: { fornecedor: { id: string } }) => p.fornecedor.id).sort()).toEqual([forn[0].perfilId, forn[2].perfilId].sort());
    });
  });
});
