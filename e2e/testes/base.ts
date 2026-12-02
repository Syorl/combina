import { expect, test as base, type Page } from '@playwright/test';

export const SENHA = process.env.E2E_SENHA ?? '';
export const email = (conta: string) => `${conta}@exemplo.combina.dev`;

let contador = 0;

/**
 * Cada teste ganha um IP de origem próprio (a API limita por IP e a suíte faz muitos logins) e começa sem
 * o tour de boas-vindas nem as dicas de primeira vez, que cobririam a tela.
 */
export const test = base.extend({
  context: async ({ context }, usar, info) => {
    contador += 1;
    const ip = `10.${(info.workerIndex % 200) + 1}.${(contador >> 8) & 255}.${contador & 255}`;
    await context.setExtraHTTPHeaders({ 'x-forwarded-for': ip });
    await context.addInitScript(() => {
      try {
        for (const k of ['combina:tour-v1', 'combina:dica:busca', 'combina:dica:mapa', 'combina:dica:chat', 'combina:cookies-v1', 'combina_demo_recolhido']) localStorage.setItem(k, '1');
      } catch {
        /* sem armazenamento: a dica só aparece */
      }
    });
    await usar(context);
  },
});

export { expect };

/** Abre a página e espera a hidratação (formulários preenchidos antes dela são zerados). */
export async function abrir(page: Page, url: string, espera: 'networkidle' | 'load' = 'networkidle') {
  await page.goto(url, { waitUntil: espera });
}

/** Mensagem de erro/aviso da tela (exclui o anunciador de rota do Next, que também é `role=alert`). */
export const alerta = (page: Page) => page.locator('[role=alert]:not([id])');

export async function entrar(page: Page, endereco: string, senha = SENHA) {
  await abrir(page, '/auth/login');
  await page.getByLabel('E-mail').fill(endereco);
  await page.getByLabel('Senha', { exact: true }).fill(senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/(painel|admin\/atencao)/);
}

export const celular = (info: { project: { name: string } }) => info.project.name.startsWith('celular');

/** Abre outra pessoa (outro contexto, outro IP de origem) no mesmo teste: usado para conversar entre duas contas. */
export async function outraPessoa(browser: import('@playwright/test').Browser, info: { project: { use: { viewport?: { width: number; height: number } | null } } }) {
  contador += 1;
  const ctx = await browser.newContext({ viewport: info.project.use.viewport ?? undefined, locale: 'pt-BR', extraHTTPHeaders: { 'x-forwarded-for': `10.250.${(contador >> 8) & 255}.${contador & 255}` } });
  await ctx.addInitScript(() => {
    try {
      for (const k of ['combina:tour-v1', 'combina:dica:busca', 'combina:dica:mapa', 'combina:dica:chat', 'combina:cookies-v1', 'combina_demo_recolhido']) localStorage.setItem(k, '1');
    } catch {
      /* sem armazenamento */
    }
  });
  return { ctx, page: await ctx.newPage() };
}

/** Cria uma conta nova de organizador pela tela de cadastro (conta própria do teste, sem disputar com os outros) e a deixa logada. */
export async function criarOrganizador(page: Page, rotulo: string): Promise<string> {
  const conta = `e2e-${rotulo}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@exemplo.combina.dev`;
  await abrir(page, '/auth/cadastro');
  await page.getByLabel('Nome', { exact: true }).fill('Pessoa E2E');
  await page.getByLabel('E-mail').fill(conta);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/painel/);
  return conta;
}

/** API direta (porta publicada da stack do e2e), para preparar estado e conferir dados sem passar pela tela. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ambiente = require('../scripts/ambiente.cjs').resolver() as { urlFront: string; urlApi: string };
export const API = process.env.E2E_API ?? ambiente.urlApi;
export const CONTAS = {
  admin: email('admin'),
  organizador: { email: email('marina.alves'), senha: SENHA },
};
/** Sem axe-core instalado, a checagem WCAG automática fica desligada. */
export const SEM_WCAG = true;
export async function semViolacoesWcag(_page: Page): Promise<void> {
  throw new Error('axe-core não está instalado neste e2e.');
}

/** Chama a API como o admin (login por API, sem usar a sessão do navegador). */
export async function chamarApi(page: Page, caminho: string, opcoes: { metodo?: 'GET' | 'POST'; corpo?: unknown } = {}) {
  const login = await page.request.post(`${API}/auth/login`, { data: { email: CONTAS.admin, senha: SENHA } });
  const { accessToken } = (await login.json()) as { accessToken: string };
  return page.request.fetch(`${API}${caminho}`, { method: opcoes.metodo ?? 'GET', headers: { Authorization: `Bearer ${accessToken}` }, data: opcoes.corpo });
}
