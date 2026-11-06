import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { MailService } from '../../src/shared/mail/mail.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { hashToken } from '../../src/shared/utils/token';

describe('Convidados, RSVP e check-in (f9-01)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mail: MailService;

  let tokenDono: string;
  let tokenMembro: string;
  let tokenTerceiro: string;
  let tokenForn: string;
  let eventoId: string;
  let solicitacaoId: string;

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
    mail = app.get(MailService);
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const http = () => request(app.getHttpServer());

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http().post('/auth/cadastro').send({ nome, email, senha: 'SenhaSegura123!', perfil, aceiteTermosVersao: '1.0' });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const tokenDoLink = (link: string) => new URL(link, 'http://x').searchParams.get('t')!;
  const codigoDoLink = (link: string) => new URL(link, 'http://x').pathname.split('/')[2];

  beforeEach(async () => {
    const dono = await cadastrar('Dono Silva', 'dono@teste.com', 'ORGANIZADOR');
    const membro = await cadastrar('Maria Membro', 'membro@teste.com', 'ORGANIZADOR');
    const terceiro = await cadastrar('Teresa Terceira', 'terceiro@teste.com', 'ORGANIZADOR');
    const forn = await cadastrar('Fornecedor Flor', 'forn@teste.com', 'FORNECEDOR');
    tokenDono = dono.token;
    tokenMembro = membro.token;
    tokenTerceiro = terceiro.token;
    tokenForn = forn.token;

    const evento = await http()
      .post('/eventos')
      .set(auth(tokenDono))
      .send({
        nome: 'Aniversário do Lucas',
        data: new Date(Date.now() + 40 * 86_400_000).toISOString(),
        municipioId: 3509502,
        endereco: 'Rua das Flores, 123',
      });
    eventoId = evento.body.id;

    // membro ativo da equipe
    await http().post(`/eventos/${eventoId}/equipe/convites`).set(auth(tokenDono)).send({ email: 'membro@teste.com' }).expect(202);
    const convites = await http().get('/convites').set(auth(tokenMembro));
    await http().post(`/convites/${convites.body[0].id}/aceitar`).set(auth(tokenMembro)).expect(204);

    // buffet contratado
    const perfil = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({ nomeComercial: 'Buffet Flor', descricao: 'Buffet', municipioId: 3509502 });
    await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });
    const servico = await prisma.servico.create({
      data: { perfilFornecedorId: perfil.body.id, categoria: 'BUFFET', titulo: 'Buffet completo', descricao: 'Buffet' },
    });
    const sol = await http()
      .post('/solicitacoes')
      .set(auth(tokenDono))
      .send({ eventoId, fornecedorId: perfil.body.id, mensagem: 'Preciso de orçamento' });
    solicitacaoId = sol.body.id;
    await prisma.solicitacao.update({ where: { id: solicitacaoId }, data: { servicoId: servico.id } });
    const prop = await http()
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set(auth(tokenForn))
      .send({ valor: 1000, descricao: 'Proposta', validaAte: new Date(Date.now() + 10 * 86_400_000).toISOString() });
    const contratacao = await http().post(`/propostas/${prop.body.id}/aceitar`).set(auth(tokenDono));
    await http().post(`/contratacoes/${contratacao.body.id}/pagar-sinal`).set(auth(tokenDono)).send({ forma: 'PIX' });
  });

  const criar = (corpo: Record<string, unknown>, token = tokenDono) =>
    http().post(`/eventos/${eventoId}/convidados`).set(auth(token)).send(corpo);

  const gerarLink = async (convidadoId: string) => {
    const r = await http().post(`/eventos/${eventoId}/convidados/${convidadoId}/link`).set(auth(tokenDono)).expect(201);
    return r.body.caminho as string;
  };

  describe('Lista e importação', () => {
    it('dono cria, importa e vê os contadores; contato fica visível ao dono e à equipe', async () => {
      await criar({ nome: 'Ana Paula', contato: 'ana@exemplo.com', grupo: 'Família', acompanhantesPermitidos: 2 }).expect(201);
      const imp = await http()
        .post(`/eventos/${eventoId}/convidados/importar`)
        .set(auth(tokenDono))
        .send({ texto: 'nome;contato;grupo;acompanhantes;restricao\nBruno;11 98888-7777;amigos;1;vegano\n\nCarla\n;sem nome\nDiego;não é contato' })
        .expect(201);
      expect(imp.body.importados).toBe(2);
      expect(imp.body.erros.map((e: { linha: number }) => e.linha)).toEqual([5, 6]);

      const lista = await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenDono)).expect(200);
      expect(lista.body.contadores).toMatchObject({ convidados: 3, confirmados: 0, pendentes: 3, recusados: 0 });
      expect(lista.body.convidados.find((c: { nome: string }) => c.nome === 'Ana Paula').grupo).toBe('família');
      expect(lista.body.evento.conviteCodigo).toMatch(/^[A-Za-z0-9_-]{22}$/);

      const daEquipe = await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenMembro)).expect(200);
      expect(daEquipe.body.souDono).toBe(false);
      expect(daEquipe.body.convidados.find((c: { nome: string }) => c.nome === 'Bruno').contato).toBe('11 98888-7777');
    });

    it('IDOR: terceiro recebe 404; fornecedor 403; equipe não cria, edita nem remove', async () => {
      const c = await criar({ nome: 'Ana' }).expect(201);
      await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenTerceiro)).expect(404);
      await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenForn)).expect(403);
      await criar({ nome: 'Intruso' }, tokenTerceiro).expect(404);
      await criar({ nome: 'Intruso' }, tokenMembro).expect(404);
      await http().patch(`/eventos/${eventoId}/convidados/${c.body.id}`).set(auth(tokenMembro)).send({ nome: 'X' }).expect(404);
      await http().delete(`/eventos/${eventoId}/convidados/${c.body.id}`).set(auth(tokenTerceiro)).expect(404);
      await http().post(`/eventos/${eventoId}/convidados/${c.body.id}/link`).set(auth(tokenMembro)).expect(404);

      // convidado de um evento não é alcançável pelo id de outro evento do mesmo dono
      const outro = await http()
        .post('/eventos')
        .set(auth(tokenDono))
        .send({ nome: 'Outro', data: new Date(Date.now() + 20 * 86_400_000).toISOString(), municipioId: 3509502 });
      await http().patch(`/eventos/${outro.body.id}/convidados/${c.body.id}`).set(auth(tokenDono)).send({ nome: 'X' }).expect(404);
      await http().delete(`/eventos/${outro.body.id}/convidados/${c.body.id}`).set(auth(tokenDono)).expect(404);
    });

    it('mass assignment: resposta, checkin e eventoId não entram pelo cadastro', async () => {
      await criar({ nome: 'Ana', resposta: 'CONFIRMADO' }).expect(400);
      await criar({ nome: 'Ana', eventoId }).expect(400);
      const c = await criar({ nome: 'Ana' }).expect(201);
      await http().patch(`/eventos/${eventoId}/convidados/${c.body.id}`).set(auth(tokenDono)).send({ checkinEm: new Date().toISOString() }).expect(400);
    });

    it('importação recusa mais de 1000 linhas', async () => {
      const texto = Array.from({ length: 1001 }, (_, i) => `Convidado ${i}`).join('\n');
      await http().post(`/eventos/${eventoId}/convidados/importar`).set(auth(tokenDono)).send({ texto }).expect(400);
      expect(await prisma.convidado.count()).toBe(0);
    });
  });

  describe('Convite público e RSVP', () => {
    it('token guardado só como hash; convidado confirma, vê o endereço e a lista conta as pessoas', async () => {
      const c = await criar({ nome: 'Ana Paula', contato: 'ana@exemplo.com', acompanhantesPermitidos: 2 }).expect(201);
      const caminho = await gerarLink(c.body.id);
      const token = tokenDoLink(caminho);
      const codigo = codigoDoLink(caminho);
      const tokens = await prisma.tokenConvidado.findMany();
      expect(tokens).toHaveLength(1);
      expect(tokens[0].tokenHash).toBe(hashToken(token));
      expect(tokens[0].tokenHash).not.toContain(token);

      const publico = await http().get(`/publico/convites/${codigo}`).expect(200);
      expect(publico.body).toMatchObject({ nome: 'Aniversário do Lucas', cancelado: false });
      expect(publico.body.endereco).toBeUndefined();
      expect(JSON.stringify(publico.body)).not.toContain('ana@exemplo.com');

      const antes = await http().post(`/publico/convites/${codigo}/acesso`).send({ token }).expect(200);
      expect(antes.body.convidado).toMatchObject({ nome: 'Ana Paula', resposta: 'PENDENTE', acompanhantesPermitidos: 2 });
      expect(antes.body.endereco).toBeUndefined();
      expect(JSON.stringify(antes.body)).not.toContain('ana@exemplo.com');

      await http().post(`/publico/convites/${codigo}/resposta`).send({ token, resposta: 'CONFIRMADO', acompanhantes: 3 }).expect(400);
      const r = await http()
        .post(`/publico/convites/${codigo}/resposta`)
        .send({ token, resposta: 'CONFIRMADO', acompanhantes: 2, restricaoAlimentar: 'Sem glúten' })
        .expect(200);
      expect(r.body.endereco).toBe('Rua das Flores, 123');
      expect(r.body.convidado).toMatchObject({ resposta: 'CONFIRMADO', acompanhantes: 2, restricaoAlimentar: 'Sem glúten' });

      const lista = await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenDono));
      expect(lista.body.contadores).toMatchObject({ confirmados: 1, pendentes: 0, pessoasConfirmadas: 3 });
      const orc = await http().get(`/eventos/${eventoId}/orcamento`).set(auth(tokenDono)).expect(200);
      expect(orc.body.convidados).toMatchObject({ confirmados: 1, pessoasConfirmadas: 3 });
    });

    it('token errado, de outro evento ou código inválido → 404 igual', async () => {
      const c = await criar({ nome: 'Ana' }).expect(201);
      const caminho = await gerarLink(c.body.id);
      const codigo = codigoDoLink(caminho);
      const falso = 'A'.repeat(43);
      await http().post(`/publico/convites/${codigo}/acesso`).send({ token: falso }).expect(404);
      await http().post(`/publico/convites/${codigo}/acesso`).send({ token: 'curto' }).expect(400);
      await http().get('/publico/convites/<script>').expect(404);

      const outro = await http()
        .post('/eventos')
        .set(auth(tokenDono))
        .send({ nome: 'Outro', data: new Date(Date.now() + 20 * 86_400_000).toISOString(), municipioId: 3509502 });
      const c2 = await http().post(`/eventos/${outro.body.id}/convidados`).set(auth(tokenDono)).send({ nome: 'Bia' });
      const l2 = await http().post(`/eventos/${outro.body.id}/convidados/${c2.body.id}/link`).set(auth(tokenDono));
      await http().post(`/publico/convites/${codigo}/acesso`).send({ token: tokenDoLink(l2.body.caminho) }).expect(404);
    });

    it('links anteriores continuam valendo; recusar zera acompanhantes', async () => {
      const c = await criar({ nome: 'Ana', acompanhantesPermitidos: 1 }).expect(201);
      const l1 = await gerarLink(c.body.id);
      const l2 = await gerarLink(c.body.id);
      const codigo = codigoDoLink(l1);
      await http().post(`/publico/convites/${codigo}/resposta`).send({ token: tokenDoLink(l1), resposta: 'CONFIRMADO', acompanhantes: 1 }).expect(200);
      const r = await http().post(`/publico/convites/${codigo}/resposta`).send({ token: tokenDoLink(l2), resposta: 'RECUSADO', acompanhantes: 1 }).expect(200);
      expect(r.body.convidado).toMatchObject({ resposta: 'RECUSADO', acompanhantes: 0 });
    });

    it('lembrete por e-mail só para quem tem e-mail e não recusou, uma vez a cada 24 h', async () => {
      const enviar = jest.spyOn(mail, 'enviar').mockResolvedValue(undefined);
      await criar({ nome: 'Ana', contato: 'ana@exemplo.com' }).expect(201);
      await criar({ nome: 'Bruno', contato: '11988887777' }).expect(201);
      const recusa = await criar({ nome: 'Carla', contato: 'carla@exemplo.com' }).expect(201);
      await prisma.convidado.update({ where: { id: recusa.body.id }, data: { resposta: 'RECUSADO' } });

      const r = await http().post(`/eventos/${eventoId}/convidados/lembretes`).set(auth(tokenDono)).expect(201);
      expect(r.body).toEqual({ enviados: 1, falhas: 0 });
      expect(enviar).toHaveBeenCalledTimes(1);
      const email = enviar.mock.calls[0][0];
      expect(email.para).toBe('ana@exemplo.com');
      expect(email.html).toContain('/convite/');
      expect(email.html).not.toContain('Rua das Flores');

      const deNovo = await http().post(`/eventos/${eventoId}/convidados/lembretes`).set(auth(tokenDono)).expect(201);
      expect(deNovo.body.enviados).toBe(0);
      enviar.mockRestore();
    });
  });

  describe('Check-in', () => {
    const paraHoje = () => prisma.evento.update({ where: { id: eventoId }, data: { data: new Date() } });

    it('só no dia do evento; equipe faz check-in por QR e por busca; terceiro não', async () => {
      const c = await criar({ nome: 'Ana' }).expect(201);
      const caminho = await gerarLink(c.body.id);
      const token = tokenDoLink(caminho);

      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenDono)).send({ token }).expect(400);
      await paraHoje();

      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenTerceiro)).send({ token }).expect(404);
      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenForn)).send({ token }).expect(403);
      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenMembro)).send({}).expect(400);

      const r1 = await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenMembro)).send({ token }).expect(201);
      expect(r1.body).toMatchObject({ jaRegistrado: false, convidado: { nome: 'Ana' } });
      const r2 = await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenDono)).send({ convidadoId: c.body.id }).expect(201);
      expect(r2.body.jaRegistrado).toBe(true);

      const lista = await http().get(`/eventos/${eventoId}/convidados`).set(auth(tokenMembro));
      expect(lista.body.contadores.chegaram).toBe(1);
      expect(lista.body.evento.diaDoEvento).toBe(true);

      await http().delete(`/eventos/${eventoId}/checkin/${c.body.id}`).set(auth(tokenMembro)).expect(204);
      expect((await prisma.convidado.findUnique({ where: { id: c.body.id } }))!.checkinEm).toBeNull();
    });

    it('QR de convidado de outro evento não faz check-in aqui', async () => {
      await paraHoje();
      const outro = await http()
        .post('/eventos')
        .set(auth(tokenDono))
        .send({ nome: 'Outro', data: new Date(Date.now() + 20 * 86_400_000).toISOString(), municipioId: 3509502 });
      const c2 = await http().post(`/eventos/${outro.body.id}/convidados`).set(auth(tokenDono)).send({ nome: 'Bia' });
      const l2 = await http().post(`/eventos/${outro.body.id}/convidados/${c2.body.id}/link`).set(auth(tokenDono));
      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenDono)).send({ token: tokenDoLink(l2.body.caminho) }).expect(404);
      await http().post(`/eventos/${eventoId}/checkin`).set(auth(tokenDono)).send({ convidadoId: c2.body.id }).expect(404);
    });
  });

  describe('Restrições alimentares para o buffet', () => {
    it('dono envia a lista no chat do buffet contratado; outra conversa ou terceiro não', async () => {
      await criar({ nome: 'Ana', restricaoAlimentar: 'Vegana' }).expect(201);
      await criar({ nome: 'Bruno' }).expect(201);
      const dados = await http().get(`/eventos/${eventoId}/convidados/restricoes`).set(auth(tokenDono)).expect(200);
      expect(dados.body.total).toBe(1);
      expect(dados.body.buffets).toEqual([{ solicitacaoId, nomeComercial: 'Buffet Flor' }]);
      expect(dados.body.texto).toContain('Ana: Vegana');

      await http().get(`/eventos/${eventoId}/convidados/restricoes`).set(auth(tokenMembro)).expect(404);
      await http().post(`/eventos/${eventoId}/convidados/restricoes/enviar`).set(auth(tokenTerceiro)).send({ solicitacaoId }).expect(404);
      await http()
        .post(`/eventos/${eventoId}/convidados/restricoes/enviar`)
        .set(auth(tokenDono))
        .send({ solicitacaoId: '00000000-0000-4000-8000-000000000000' })
        .expect(404);

      await http().post(`/eventos/${eventoId}/convidados/restricoes/enviar`).set(auth(tokenDono)).send({ solicitacaoId }).expect(201);
      const msgs = await prisma.mensagem.findMany({ where: { solicitacaoId } });
      expect(msgs.some((m) => m.texto?.includes('Ana: Vegana'))).toBe(true);
    });
  });
});
