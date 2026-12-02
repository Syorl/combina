import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Equipe do evento (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenDono: string;
  let tokenMembro: string;
  let tokenTerceiro: string;
  let tokenForn: string;
  let idMembro: string;
  let idTerceiro: string;
  let eventoId: string;
  let solicitacaoId: string;
  let contratacaoId: string;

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
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const http = () => request(app.getHttpServer());

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http().post('/auth/cadastro').send({ nome, email, senha: 'SenhaSegura123!', perfil,
        aceiteTermosVersao: '1.0',
      });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const convidar = (email: string, token = tokenDono, evento = eventoId) =>
    http().post(`/eventos/${evento}/equipe/convites`).set(auth(token)).send({ email });

  const conviteDe = async (token: string): Promise<string> => {
    const r = await http().get('/convites').set(auth(token)).expect(200);
    return r.body[0].id;
  };

  const entrarNaEquipe = async () => {
    await convidar('membro@teste.com').expect(202);
    await http().post(`/convites/${await conviteDe(tokenMembro)}/aceitar`).set(auth(tokenMembro)).expect(204);
  };

  beforeEach(async () => {
    const dono = await cadastrar('Dono Silva', 'dono@teste.com', 'ORGANIZADOR');
    const membro = await cadastrar('Maria Membro', 'membro@teste.com', 'ORGANIZADOR');
    const terceiro = await cadastrar('Teresa Terceira', 'terceiro@teste.com', 'ORGANIZADOR');
    const forn = await cadastrar('Fornecedor Flor', 'forn@teste.com', 'FORNECEDOR');
    tokenDono = dono.token;
    tokenMembro = membro.token;
    tokenTerceiro = terceiro.token;
    tokenForn = forn.token;
    idMembro = membro.id;
    idTerceiro = terceiro.id;

    const perfil = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({ nomeComercial: 'Buffet Flor', descricao: 'Buffet', municipioId: 3509502 });
    await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });

    const evento = await http()
      .post('/eventos')
      .set(auth(tokenDono))
      .send({ nome: 'Casamento', data: new Date(Date.now() + 40 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoId = evento.body.id;

    const sol = await http()
      .post('/solicitacoes')
      .set(auth(tokenDono))
      .send({ eventoId, fornecedorId: perfil.body.id, mensagem: 'Preciso de orçamento' });
    solicitacaoId = sol.body.id;
    const prop = await http()
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set(auth(tokenForn))
      .send({ valor: 1000, descricao: 'Proposta secreta de valores', validaAte: new Date(Date.now() + 10 * 86_400_000).toISOString() });
    const contratacao = await http().post(`/propostas/${prop.body.id}/aceitar`).set(auth(tokenDono));
    contratacaoId = contratacao.body.id;
    await http().post(`/contratacoes/${contratacaoId}/pagar-sinal`).set(auth(tokenDono)).send({ forma: 'PIX' });
  });

  describe('Convites', () => {
    it('resposta idêntica (202) para e-mail existente, inexistente, o próprio dono e conta de outro perfil', async () => {
      const respostas = await Promise.all([
        convidar('membro@teste.com'),
        convidar('ninguem@teste.com'),
        convidar('dono@teste.com'),
        convidar('forn@teste.com'),
      ]);
      for (const r of respostas) {
        expect(r.status).toBe(202);
        expect(r.body).toEqual(respostas[0].body);
      }
      // só a conta existente de organizador recebeu convite e notificação
      expect(await prisma.membroEvento.count()).toBe(1);
      const notif = await prisma.notificacao.findMany({ where: { tipo: 'CONVITE_EQUIPE' } });
      expect(notif).toHaveLength(1);
      expect(notif[0].usuarioId).toBe(idMembro);
      expect(notif[0].link).toBe('/painel');
    });

    it('só o dono convida: membro e terceiro recebem 404; fornecedor 403', async () => {
      await entrarNaEquipe();
      await convidar('terceiro@teste.com', tokenMembro).expect(404);
      await convidar('terceiro@teste.com', tokenTerceiro).expect(404);
      await convidar('terceiro@teste.com', tokenForn).expect(403);
    });

    it('convite repetido não duplica nem notifica de novo; recusado pode ser convidado outra vez', async () => {
      await convidar('membro@teste.com').expect(202);
      await convidar('membro@teste.com').expect(202);
      const aposRepetido = await prisma.notificacao.findMany({ where: { tipo: 'CONVITE_EQUIPE' } });
      expect(aposRepetido).toHaveLength(1);
      expect(aposRepetido[0].agrupadas).toBe(1);
      await http().post(`/convites/${await conviteDe(tokenMembro)}/recusar`).set(auth(tokenMembro)).expect(204);
      expect((await http().get('/convites').set(auth(tokenMembro))).body).toHaveLength(0);
      await convidar('membro@teste.com').expect(202);
      expect((await http().get('/convites').set(auth(tokenMembro))).body).toHaveLength(1);
      const aposNovoConvite = await prisma.notificacao.findMany({ where: { tipo: 'CONVITE_EQUIPE' } });
      const totalNotificacoes = aposNovoConvite.reduce((acc, n) => acc + n.agrupadas, 0);
      expect(totalNotificacoes).toBe(2);
    });

    it('terceiro não aceita nem recusa convite alheio (404) e o convite segue pendente', async () => {
      await convidar('membro@teste.com').expect(202);
      const id = await conviteDe(tokenMembro);
      await http().post(`/convites/${id}/aceitar`).set(auth(tokenTerceiro)).expect(404);
      await http().post(`/convites/${id}/recusar`).set(auth(tokenDono)).expect(404);
      expect((await http().get('/convites').set(auth(tokenMembro))).body).toHaveLength(1);
      expect((await http().get('/convites').set(auth(tokenTerceiro))).body).toHaveLength(0);
    });

    it('convite respondido não pode ser respondido de novo', async () => {
      await convidar('membro@teste.com').expect(202);
      const id = await conviteDe(tokenMembro);
      await http().post(`/convites/${id}/aceitar`).set(auth(tokenMembro)).expect(204);
      await http().post(`/convites/${id}/aceitar`).set(auth(tokenMembro)).expect(404);
      await http().post(`/convites/${id}/recusar`).set(auth(tokenMembro)).expect(404);
    });

    it('limita a equipe a 20 membros não removidos', async () => {
      const usuarios = Array.from({ length: 20 }, (_, i) => ({
        nome: `Org ${i}`,
        email: `lote${i}@teste.com`,
        senhaHash: 'x',
        perfil: 'ORGANIZADOR' as const,
      }));
      await prisma.usuario.createMany({ data: usuarios });
      const criados = await prisma.usuario.findMany({ where: { email: { startsWith: 'lote' } } });
      await prisma.membroEvento.createMany({ data: criados.map((u) => ({ eventoId, usuarioId: u.id, status: 'ATIVO' as const })) });
      await convidar('membro@teste.com').expect(409);
      await convidar('ninguem@teste.com').expect(409); // mesma resposta, exista a conta ou não
      // remover libera vaga
      const um = await prisma.membroEvento.findFirstOrThrow({ where: { eventoId } });
      await http().delete(`/eventos/${eventoId}/equipe/${um.id}`).set(auth(tokenDono)).expect(204);
      await convidar('membro@teste.com').expect(202);
    });

    it('valida o e-mail e rejeita campos extras', async () => {
      await convidar('nao-e-email').expect(400);
      await http().post(`/eventos/${eventoId}/equipe/convites`).set(auth(tokenDono)).send({ email: 'a@b.com', perfil: 'ADMIN' }).expect(400);
    });
  });

  describe('Acesso do membro', () => {
    beforeEach(entrarNaEquipe);

    it('membro ativo lê e escreve tarefas e cronograma', async () => {
      const tarefa = await http()
        .post(`/eventos/${eventoId}/tarefas`)
        .set(auth(tokenMembro))
        .send({ titulo: 'Contratar DJ', responsavelId: idMembro })
        .expect(201);
      expect(tarefa.body.responsavelUsuario).toEqual({ nome: 'Maria Membro' });
      await http().patch(`/eventos/${eventoId}/tarefas/${tarefa.body.id}`).set(auth(tokenMembro)).send({ status: 'CONCLUIDA' }).expect(200);
      const lista = await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenDono)).expect(200);
      expect(lista.body[0].status).toBe('CONCLUIDA');
      await http().delete(`/eventos/${eventoId}/tarefas/${tarefa.body.id}`).set(auth(tokenMembro)).expect(200);

      const inicio = new Date(Date.now() + 40 * 86_400_000).toISOString();
      const item = await http().post(`/eventos/${eventoId}/cronograma`).set(auth(tokenMembro)).send({ inicio, atividade: 'Cerimônia' }).expect(201);
      await http().patch(`/eventos/${eventoId}/cronograma/${item.body.id}`).set(auth(tokenMembro)).send({ atividade: 'Cerimônia religiosa' }).expect(200);
      const cron = await http().get(`/eventos/${eventoId}/cronograma`).set(auth(tokenMembro)).expect(200);
      expect(cron.body.map((i: { origem: string }) => i.origem).sort()).toEqual(['CONTRATACAO', 'MANUAL']);
      // o texto da proposta (e valores) não chega ao membro
      expect(JSON.stringify(cron.body)).not.toContain('secreta');
      await http().delete(`/eventos/${eventoId}/cronograma/${item.body.id}`).set(auth(tokenMembro)).expect(200);
    });

    it('membro recebe 404 em orçamento, solicitações, contratações, chat, edição e cancelamento do evento', async () => {
      const m = (c: request.Test) => c.set(auth(tokenMembro));
      await m(http().get(`/eventos/${eventoId}/orcamento`)).expect(404);
      await m(http().put(`/eventos/${eventoId}/orcamento`).send({ teto: 100 })).expect(404);
      await m(http().get(`/eventos/${eventoId}/gastos`)).expect(404);
      await m(http().get(`/eventos/${eventoId}`)).expect(404);
      await m(http().patch(`/eventos/${eventoId}`).send({ nome: 'Invadido' })).expect(404);
      await m(http().post(`/eventos/${eventoId}/cancelar`)).expect(404);
      await m(http().get(`/solicitacoes/${solicitacaoId}`)).expect(404);
      await m(http().get('/solicitacoes/enviadas')).expect(200).expect(({ body }) => expect(body.dados).toHaveLength(0));
      await m(http().get(`/solicitacoes/${solicitacaoId}/propostas`)).expect(404);
      await m(http().get(`/solicitacoes/${solicitacaoId}/mensagens`)).expect(404);
      await m(http().get(`/contratacoes/${contratacaoId}`)).expect(404);
      await m(http().get('/contratacoes')).expect(200).expect(({ body }) => expect(body.dados).toHaveLength(0));
      await m(http().post(`/contratacoes/${contratacaoId}/cancelar`).send({ motivo: 'x' })).expect(404);
    });

    it('lista a equipe sem e-mails para o membro e com e-mails para o dono', async () => {
      const doMembro = await http().get(`/eventos/${eventoId}/equipe`).set(auth(tokenMembro)).expect(200);
      expect(doMembro.body.souDono).toBe(false);
      expect(doMembro.body.dono).toMatchObject({ nome: 'Dono Silva' });
      expect(doMembro.body.membros[0]).not.toHaveProperty('email');
      const doDono = await http().get(`/eventos/${eventoId}/equipe`).set(auth(tokenDono)).expect(200);
      expect(doDono.body.souDono).toBe(true);
      expect(doDono.body.membros[0]).toMatchObject({ nome: 'Maria Membro', email: 'membro@teste.com', status: 'ATIVO' });
      await http().get(`/eventos/${eventoId}/equipe`).set(auth(tokenTerceiro)).expect(404);
    });

    it('"eventos da equipe" lista só onde sou membro ativo, com o nome do dono', async () => {
      const r = await http().get('/eventos/equipe').set(auth(tokenMembro)).expect(200);
      expect(r.body).toHaveLength(1);
      expect(r.body[0]).toMatchObject({ id: eventoId, nome: 'Casamento', organizador: { nome: 'Dono Silva' } });
      expect(r.body[0]).not.toHaveProperty('organizadorId');
      expect((await http().get('/eventos/equipe').set(auth(tokenTerceiro))).body).toEqual([]);
    });

    it('responsável de tarefa só pode ser dono ou membro ativo (outro é 400)', async () => {
      await http().post(`/eventos/${eventoId}/tarefas`).set(auth(tokenDono)).send({ titulo: 'T1', responsavelId: idTerceiro }).expect(400);
      const ok = await http().post(`/eventos/${eventoId}/tarefas`).set(auth(tokenDono)).send({ titulo: 'T2', responsavelId: idMembro }).expect(201);
      await http().patch(`/eventos/${eventoId}/tarefas/${ok.body.id}`).set(auth(tokenDono)).send({ responsavelId: idTerceiro }).expect(400);
      const limpo = await http().patch(`/eventos/${eventoId}/tarefas/${ok.body.id}`).set(auth(tokenDono)).send({ responsavelId: null }).expect(200);
      expect(limpo.body.responsavelId).toBeNull();
    });

    it('evento cancelado: membro lê, mas não escreve', async () => {
      await prisma.evento.update({ where: { id: eventoId }, data: { status: 'CANCELADO' } });
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(200);
      await http().post(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).send({ titulo: 'Tarde demais' }).expect(400);
    });
  });

  describe('Perda de acesso', () => {
    it('convidado ainda não aceito, recusado e removido recebem 404', async () => {
      await convidar('membro@teste.com').expect(202);
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(404);
      await http().get('/eventos/equipe').set(auth(tokenMembro)).expect(200).expect(({ body }) => expect(body).toEqual([]));

      await http().post(`/convites/${await conviteDe(tokenMembro)}/recusar`).set(auth(tokenMembro)).expect(204);
      await http().get(`/eventos/${eventoId}/cronograma`).set(auth(tokenMembro)).expect(404);

      await convidar('membro@teste.com').expect(202);
      await http().post(`/convites/${await conviteDe(tokenMembro)}/aceitar`).set(auth(tokenMembro)).expect(204);
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(200);

      const registro = await prisma.membroEvento.findFirstOrThrow({ where: { eventoId } });
      await http().delete(`/eventos/${eventoId}/equipe/${registro.id}`).set(auth(tokenDono)).expect(204);
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(404);
      await http().post(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).send({ titulo: 'x' }).expect(404);
      await http().get(`/eventos/${eventoId}/equipe`).set(auth(tokenMembro)).expect(404);
    });

    it('só o dono remove; membro e terceiro recebem 404; membro sai por conta própria', async () => {
      await entrarNaEquipe();
      const registro = await prisma.membroEvento.findFirstOrThrow({ where: { eventoId } });
      await http().delete(`/eventos/${eventoId}/equipe/${registro.id}`).set(auth(tokenMembro)).expect(404);
      await http().delete(`/eventos/${eventoId}/equipe/${registro.id}`).set(auth(tokenTerceiro)).expect(404);

      await http().post(`/eventos/${eventoId}/equipe/sair`).set(auth(tokenTerceiro)).expect(404);
      await http().post(`/eventos/${eventoId}/equipe/sair`).set(auth(tokenDono)).expect(404);
      await http().post(`/eventos/${eventoId}/equipe/sair`).set(auth(tokenMembro)).expect(204);
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(404);
      await http().post(`/eventos/${eventoId}/equipe/sair`).set(auth(tokenMembro)).expect(404);
    });

    it('membro removido pode ser convidado de novo e volta a ter acesso após aceitar', async () => {
      await entrarNaEquipe();
      await http().post(`/eventos/${eventoId}/equipe/sair`).set(auth(tokenMembro)).expect(204);
      await convidar('membro@teste.com').expect(202);
      await http().post(`/convites/${await conviteDe(tokenMembro)}/aceitar`).set(auth(tokenMembro)).expect(204);
      await http().get(`/eventos/${eventoId}/tarefas`).set(auth(tokenMembro)).expect(200);
    });

    it('autenticação obrigatória e fornecedor não acessa convites', async () => {
      await http().get('/convites').expect(401);
      await http().get('/convites').set(auth(tokenForn)).expect(403);
      await http().get('/eventos/equipe').set(auth(tokenForn)).expect(403);
    });
  });
});
