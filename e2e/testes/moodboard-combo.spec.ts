import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';
import { API, SENHA, abrir, criarOrganizador, email, entrar, expect, outraPessoa, test } from './base';

/** Moodboard do evento e Combina Combo (f9-14). O estado é preparado pela API; o que importa para a pessoa é conferido na tela. */

async function token(req: APIRequestContext, conta: string): Promise<string> {
  const r = await req.post(`${API}/auth/login`, { data: { email: conta, senha: SENHA } });
  expect(r.ok(), `login de ${conta}`).toBeTruthy();
  return ((await r.json()) as { accessToken: string }).accessToken;
}

/** O painel "Roteiro da Demo" (DEMO_HABILITADA na stack) cobre o canto da tela: começa recolhido. */
const semRoteiroDemo = (ctx: BrowserContext) =>
  ctx.addInitScript(() => {
    try {
      localStorage.setItem('combina_demo_recolhido', '1');
    } catch {
      /* sem armazenamento */
    }
  });

const com = (t: string) => ({ Authorization: `Bearer ${t}` });

interface Loja {
  perfilId: string;
  servicoId: string;
  fotos: string[];
}

async function loja(req: APIRequestContext, conta: string): Promise<Loja & { token: string }> {
  const t = await token(req, conta);
  const perfil = (await (await req.get(`${API}/fornecedores/meu-perfil`, { headers: com(t) })).json()) as { id: string };
  const pub = (await (await req.get(`${API}/fornecedores/${perfil.id}`, { headers: com(t) })).json()) as {
    servicos: Array<{ id: string }>;
    fotos?: Array<{ id: string }>;
  };
  return { token: t, perfilId: perfil.id, servicoId: pub.servicos[0].id, fotos: (pub.fotos ?? []).map((f) => f.id) };
}

/** Organizador novo (sem pedidos antigos) com um evento futuro, criado pela API. */
async function organizadorComEvento(page: Page, rotulo: string) {
  const conta = await criarOrganizador(page, rotulo);
  const t = await token(page.request, conta);
  const data = new Date(Date.now() + 60 * 86_400_000).toISOString();
  const r = await page.request.post(`${API}/eventos`, { headers: com(t), data: { nome: `Festa ${rotulo} ${Date.now()}`, data, convidadosEstimados: 80 } });
  expect(r.status(), await r.text()).toBe(201);
  const evento = (await r.json()) as { id: string; nome: string };
  return { conta, token: t, evento };
}

test.describe('Moodboard e Combina Combo', () => {
  test.beforeEach(({ context }) => semRoteiroDemo(context));

  test('moodboard: salva 3 fotos, anexa no pedido e o fornecedor vê só para leitura', async ({ page, browser }, info) => {
    const org = await organizadorComEvento(page, 'moodboard');
    const forn = await loja(page.request, email('fornecedor003'));
    expect(forn.fotos.length).toBeGreaterThanOrEqual(3);

    for (const fotoId of forn.fotos.slice(0, 3)) {
      const r = await page.request.post(`${API}/eventos/${org.evento.id}/moodboard`, { headers: com(org.token), data: { fotoId } });
      expect(r.status(), await r.text()).toBe(201);
    }

    // O organizador vê o mural com as 3 fotos.
    await abrir(page, `/organizador/eventos/${org.evento.id}/moodboard`, 'load');
    await expect(page.getByRole('img', { name: /Apresentação profissional/ })).toHaveCount(3);

    // Pedido de orçamento com o moodboard anexado.
    const pedido = await page.request.post(`${API}/solicitacoes`, {
      headers: com(org.token),
      data: { eventoId: org.evento.id, fornecedorId: forn.perfilId, mensagem: 'Quero um orçamento com estas referências', anexarMoodboard: true },
    });
    expect(pedido.status(), await pedido.text()).toBe(201);
    const { id: solicitacaoId } = (await pedido.json()) as { id: string };

    // O fornecedor abre a solicitação e vê o moodboard do cliente.
    const outro = await outraPessoa(browser, info);
    await semRoteiroDemo(outro.ctx);
    await entrar(outro.page, email('fornecedor003'));
    await abrir(outro.page, `/fornecedor/solicitacoes/${solicitacaoId}`, 'load');
    await expect(outro.page.getByRole('heading', { name: 'Moodboard do cliente' })).toBeVisible();
    await expect(outro.page.getByRole('img', { name: /Apresentação profissional/ })).toHaveCount(3);
    await outro.ctx.close();
  });

  test('combo: fornecedor cria, parceiro aceita, cliente pede e saem duas solicitações', async ({ page, browser }, info) => {
    const criador = await loja(page.request, email('fornecedor004'));
    const parceiro = await loja(page.request, email('fornecedor005'));
    const nome = `Combo e2e ${info.project.name} ${Date.now()}`;

    const criado = await page.request.post(`${API}/fornecedor/combos`, {
      headers: com(criador.token),
      data: { nome, descricao: 'Buffet e bebidas juntos, com desconto para o cliente.', descontoPercentual: 10, servicoId: criador.servicoId, parceiros: [parceiro.perfilId] },
    });
    expect(criado.status(), await criado.text()).toBe(201);
    const { id: comboId } = (await criado.json()) as { id: string };

    // Antes do aceite o combo não aparece para o público.
    expect((await page.request.get(`${API}/combos/${comboId}`)).status()).toBe(404);

    // O parceiro aceita pelo app.
    const p = await outraPessoa(browser, info);
    await semRoteiroDemo(p.ctx);
    await entrar(p.page, email('fornecedor005'));
    await abrir(p.page, '/fornecedor/combos', 'load');
    const cartao = p.page.locator('li').filter({ has: p.page.getByRole('heading', { name: nome, exact: true }) });
    await cartao.getByRole('button', { name: 'Aceitar e entrar' }).click();
    await expect(p.page.getByText('Você entrou no combo.')).toBeVisible();
    await p.ctx.close();
    await expect.poll(async () => (await page.request.get(`${API}/combos/${comboId}`)).status()).toBe(200);

    // O cliente pede orçamento do combo pela tela.
    const org = await organizadorComEvento(page, 'combo');
    await abrir(page, `/organizador/combos/${comboId}`, 'load');
    await expect(page.getByRole('heading', { name: nome, level: 1 }).first()).toBeVisible();
    // Preencher antes da hidratação zera o campo: repete até o botão habilitar.
    const pedir = page.getByRole('button', { name: /Pedir orçamento às 2 lojas/ });
    await expect(async () => {
      await page.getByLabel('Mensagem para as lojas').fill('Queremos o combo para 80 convidados.');
      await expect(pedir).toBeEnabled({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await pedir.click();
    await expect(page.getByText('Pedido enviado para 2 lojas')).toBeVisible();

    // Duas solicitações, uma por parceiro, ligadas pelo mesmo comboId.
    const enviadas = (await (await page.request.get(`${API}/solicitacoes/enviadas`, { headers: com(org.token), params: { eventoId: org.evento.id } })).json()) as {
      dados: Array<{ comboId?: string | null }>;
    };
    const doCombo = enviadas.dados.filter((s) => s.comboId === comboId);
    expect(doCombo).toHaveLength(2);
  });
});
