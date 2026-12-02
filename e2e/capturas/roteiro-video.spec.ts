import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page, TestInfo } from '@playwright/test';
import { abrir, celular, email, entrar, expect, test } from '../testes/base';

/**
 * Capturas do roteiro do vídeo (docs/apresentacao/roteiro-video.md), uma cena por teste, em vídeo headless.
 * Fora de `testes/`: não entra no e2e. Config própria em capturas/playwright.config.ts (1280×720 e 390×844).
 * Cada vídeo é salvo em docs/apresentacao/capturas/<cena>-<projeto>.webm (fora do git).
 *
 * É material bruto de apresentação, não teste: os passos "de enfeite" (rolar, abrir um menu) usam `talvez`,
 * que não derruba a cena se a tela mudou; os essenciais continuam com `expect`.
 */

const DESTINO = join(__dirname, '..', '..', 'docs', 'apresentacao', 'capturas');
mkdirSync(DESTINO, { recursive: true });

const nomeCena = (info: TestInfo) => info.title.split(' ')[0];
const arquivo = (info: TestInfo, sufixo = '') => join(DESTINO, `${nomeCena(info)}-${info.project.name}${sufixo}.webm`);

/** Tempo para quem assiste acompanhar. */
const pausa = (page: Page, ms = 1_200) => page.waitForTimeout(ms);

/** Passo de enfeite: tenta, e segue a gravação se não der. */
async function talvez(descricao: string, passo: () => Promise<unknown>) {
  try {
    await passo();
  } catch {
    test.info().annotations.push({ type: 'pulado', description: descricao });
  }
}

/** Rola a página devagar até o fim (ou `vezes` telas), como numa gravação manual. */
async function rolarDevagar(page: Page, vezes = 6) {
  for (let i = 0; i < vezes; i++) {
    await page.mouse.wheel(0, 420);
    await pausa(page, 700);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await pausa(page, 800);
}

/** Outra pessoa com o próprio vídeo (convidado do Link da Galera, fornecedor ao lado da organizadora). */
async function outraPessoaGravando(browser: Browser, info: TestInfo, rotulo: string) {
  const tamanho = info.project.use.viewport ?? { width: 1280, height: 720 };
  const ctx = await browser.newContext({
    viewport: tamanho,
    hasTouch: info.project.use.hasTouch,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    recordVideo: { dir: info.outputPath('extra'), size: tamanho },
    extraHTTPHeaders: { 'x-forwarded-for': `10.251.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
  });
  await ctx.addInitScript(() => {
    for (const k of ['combina:tour-v1', 'combina:dica:busca', 'combina:dica:mapa', 'combina:dica:chat', 'combina:cookies-v1', 'combina_demo_recolhido']) {
      try {
        localStorage.setItem(k, '1');
      } catch {
        /* sem armazenamento */
      }
    }
  });
  const page = await ctx.newPage();
  const fechar = async () => {
    await ctx.close();
    await page.video()?.saveAs(arquivo(info, `-${rotulo}`));
  };
  return { page, fechar };
}

/** Navegação principal: trilho lateral no computador, barra inferior no celular. */
const navegacao = (page: Page) => page.getByRole('navigation', { name: 'Navegação principal' }).last();

test.afterEach(async ({ page }, info) => {
  await page.close();
  await page.video()?.saveAs(arquivo(info));
});

test('01-abertura: página inicial pública', async ({ page }) => {
  await abrir(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: /Seu evento inteiro, combinado/ })).toBeVisible();
  await pausa(page, 2_000);
  await rolarDevagar(page, 8);
  await page.getByRole('link', { name: 'Já tenho conta' }).first().hover();
  await pausa(page);
});

test('02-inicio: entrar, selo de nota no topo e o botão Agora', async ({ page }, info) => {
  await entrar(page, email('marina.alves'));
  await pausa(page, 1_500);
  if (!celular(info)) {
    const selo = page.getByTestId('selo-nota-topo');
    await expect(selo).toBeVisible();
    await selo.hover();
    await pausa(page);
    await talvez('recolher e expandir o trilho', async () => {
      await page.getByRole('button', { name: 'Recolher menu lateral' }).click();
      await pausa(page);
      await page.getByRole('button', { name: 'Expandir menu lateral' }).click();
      await pausa(page);
    });
  }
  await expect(navegacao(page).getByRole('link', { name: /Agora/ })).toBeVisible();
  await navegacao(page).getByRole('link', { name: /Agora/ }).hover();
  await pausa(page);
  await talvez('busca Ctrl+K', async () => {
    await page.getByRole('button', { name: /Buscar fornecedor, evento ou contratação/ }).first().click();
    await expect(page.getByRole('dialog', { name: 'Buscar no Combina' })).toBeVisible();
    await pausa(page);
    await page.keyboard.press('Escape');
  });
  await rolarDevagar(page, 4);
});

test('03-loja: encontrar fornecedor e abrir o pedido de orçamento', async ({ page }, info) => {
  await entrar(page, email('marina.alves'));
  await abrir(page, '/organizador/marketplace', 'load');
  await pausa(page, 1_500);
  await rolarDevagar(page, 3);
  await page.locator('main a[href^="/organizador/marketplace/"]').first().click();
  await expect(page).toHaveURL(/\/organizador\/marketplace\/[0-9a-f-]{36}/);
  await pausa(page, 1_500);
  await rolarDevagar(page, 6);
  await talvez('abrir o pedido de orçamento', async () => {
    if (celular(info)) await page.getByRole('button', { name: 'Pedir orçamento' }).first().click();
    await page.getByLabel('Mensagem para o fornecedor').fill('Olá! Quero um orçamento para o meu evento.');
    await pausa(page, 1_500);
  });
});

test('04-fornecedor: solicitações com o selo de nota do cliente', async ({ page }) => {
  await entrar(page, email('fornecedor001'));
  await pausa(page);
  await abrir(page, '/fornecedor/solicitacoes', 'load');
  await expect(page.getByTestId('selo-nota-cliente').first()).toBeVisible();
  await page.getByTestId('selo-nota-cliente').first().hover();
  await pausa(page, 1_500);
  await page.locator('main a[href^="/fornecedor/solicitacoes/"]').first().click();
  await expect(page.getByTestId('selo-nota-cliente-detalhe')).toBeVisible();
  await pausa(page, 1_500);
  await rolarDevagar(page, 4);
});

test('05-pedidos-conversas: pedidos, contratação e conversas', async ({ page }) => {
  await entrar(page, email('marina.alves'));
  await navegacao(page).getByRole('link', { name: /Pedidos/ }).click();
  await expect(page).toHaveURL(/\/organizador\/pedidos/);
  await pausa(page, 1_500);
  await talvez('abrir uma contratação', async () => {
    await abrir(page, '/organizador/contratacoes', 'load');
    await page.locator('main a[href^="/organizador/contratacoes/"]').first().click();
    await pausa(page, 1_500);
    await rolarDevagar(page, 4);
  });
  await abrir(page, '/conversas', 'load');
  await pausa(page);
  await talvez('abrir a primeira conversa', async () => {
    await page.getByRole('list', { name: 'Lista de conversas' }).getByRole('link').first().click();
    await pausa(page, 2_000);
  });
});

test('06-agora: da frase ao pedido concluído e "Avalie X"', async ({ page }) => {
  await entrar(page, email('marina.alves'));
  await navegacao(page).getByRole('link', { name: /Agora/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Pra agora.' })).toBeVisible();
  await pausa(page);

  await page.getByLabel('O que você quer agora?').pressSequentially('pizza e cerveja pra 8, aqui em casa, em 1 hora', { delay: 35 });
  await page.getByRole('button', { name: 'Montar' }).click();
  await expect(page.getByRole('region', { name: 'Rascunho do pedido' }).getByText('Entendi assim. Confere?')).toBeVisible();
  await pausa(page, 1_500);

  await page.getByRole('button', { name: /Resenha em casa/ }).click();
  await expect(page.getByRole('heading', { name: 'Quanto pedir?' })).toBeVisible();
  await pausa(page, 1_500);

  const abertos = page.locator('#abertos');
  await talvez('mostrar o radar', async () => {
    await abertos.getByRole('tab', { name: 'Radar' }).click();
    await pausa(page, 2_000);
    await abertos.getByRole('tab', { name: 'Lista' }).click();
  });
  await abertos.getByRole('link', { name: 'Tudo', exact: true }).click();
  await abertos.locator('a[href^="/agora/fornecedores/"]').filter({ hasText: /Pizzaria Napolitana|Smash & Co|Gelo Cristal/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Cardápio de hoje' })).toBeVisible();
  await pausa(page);

  await page.getByRole('button', { name: /^Adicionar / }).first().click();
  const item = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: /^Adicionar •/ }) });
  await item.getByLabel(/Alguma observação/).pressSequentially('sem cebola', { delay: 40 });
  await pausa(page, 600);
  await item.getByRole('button', { name: /^Adicionar •/ }).click();
  await page.getByRole('button', { name: /Revisar e pedir/ }).click();
  const folha = page.getByRole('dialog', { name: 'Finalizar pedido' });
  await expect(folha).toBeVisible();
  const retirada = folha.getByRole('radio', { name: 'Retirada' });
  if (await retirada.count()) await retirada.click();
  const endereco = folha.getByLabel('Endereço de entrega');
  if (await endereco.count()) await endereco.fill('Rua das Flores, 123, ap. 4');
  await pausa(page);
  await folha.getByRole('button', { name: /^Fazer pedido/ }).click();

  // Acompanhamento ao vivo (modo demo da stack: a loja aceita e avança sozinha).
  await expect(page).toHaveURL(/\/agora\/pedidos\/[0-9a-f-]{36}/);
  await expect(page.getByRole('status', { name: 'Pedido concluído' })).toBeVisible({ timeout: 150_000 });
  const avalie = page.getByTestId('cartao-avaliar-rapido').or(page.getByRole('heading', { name: /^Avalie / }));
  await avalie.first().scrollIntoViewIfNeeded();
  await pausa(page, 1_500);
  await page.getByRole('radiogroup', { name: 'Sua nota' }).getByRole('radio', { name: '5 estrelas' }).click();
  await page.getByRole('button', { name: 'Pontual' }).click();
  await pausa(page);
  await page.getByRole('button', { name: 'Enviar avaliação' }).click();
  await expect(page.getByRole('heading', { name: 'E os itens?' })).toBeVisible();
  await pausa(page, 1_500);
});

test('07-galera: Link da Galera com um convidado', async ({ page, browser }, info) => {
  await entrar(page, email('marina.alves'));
  await abrir(page, '/organizador/agora/grupos/novo', 'load');
  await expect(page.getByRole('heading', { name: 'Criar Link da Galera' })).toBeVisible();
  await page.getByLabel('Título ou ocasião do grupo').pressSequentially('Resenha do time', { delay: 40 });
  const cartoes = page.locator('label:has(input[name="opcoes"])');
  for (const i of [0, 1]) if ((await cartoes.count()) > i) await cartoes.nth(i).click();
  await pausa(page);
  await page.getByRole('button', { name: 'Criar link da galera' }).click();
  await expect(page).toHaveURL(/\/organizador\/agora\/grupos\/[a-zA-Z0-9-]+/);
  const urlConvite = await page.locator('input[readonly]').first().inputValue();
  const codigo = urlConvite.split('/agora/convite/')[1];
  await pausa(page, 1_500);

  const convidado = await outraPessoaGravando(browser, info, 'convidado');
  try {
    await abrir(convidado.page, `/agora/convite/${codigo}`);
    await expect(convidado.page.getByRole('heading', { name: /Quem é você na galera\?/i })).toBeVisible();
    await convidado.page.getByLabel(/Seu apelido/i).pressSequentially('Lucas', { delay: 60 });
    await convidado.page.getByRole('button', { name: 'Entrar e votar' }).click();
    await expect(convidado.page.getByText(/Lucas/).first()).toBeVisible();
    await talvez('votar', () => convidado.page.getByRole('button', { name: 'Votar' }).first().click());
    await convidado.page.getByRole('button', { name: 'Vou!' }).click();
    await expect(convidado.page.getByText('Presença atualizada!')).toBeVisible();
    await pausa(convidado.page, 1_500);
  } finally {
    await convidado.fechar();
  }

  await abrir(page, page.url(), 'load');
  await expect(page.getByRole('heading', { name: 'Calculadora de Quantidades' })).toBeVisible();
  await page.getByRole('heading', { name: 'Calculadora de Quantidades' }).scrollIntoViewIfNeeded();
  await pausa(page, 1_500);
  await page.getByRole('heading', { name: 'Divisão da Conta' }).scrollIntoViewIfNeeded();
  await pausa(page, 2_000);
});

test('08-reputacao: "Avalie X" e Minha reputação', async ({ page }) => {
  await entrar(page, email('marina.alves'));
  await talvez('achar uma contratação com "Avalie X"', async () => {
    await abrir(page, '/organizador/contratacoes', 'load');
    const links = await page.locator('main a[href^="/organizador/contratacoes/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    for (const href of links.slice(0, 8)) {
      await abrir(page, href, 'load');
      const cartao = page.getByTestId('cartao-avaliar-rapido');
      if (await cartao.count()) {
        await cartao.scrollIntoViewIfNeeded();
        await pausa(page, 2_500);
        return;
      }
    }
    throw new Error('nenhuma contratação para avaliar');
  });
  await page.getByTestId('botao-menu-conta').click();
  await expect(page.getByTestId('selo-nota-menu')).toBeVisible();
  await pausa(page, 1_500);
  await page.getByRole('link', { name: 'Minha reputação' }).click();
  await expect(page.getByTestId('nota-reputacao-grande')).toBeVisible();
  await pausa(page, 1_500);
  await rolarDevagar(page, 5);
});

test('09-fornecedor-admin: início, combos, fila do Agora e admin', async ({ page, browser }, info) => {
  await entrar(page, email('fornecedor001'));
  await pausa(page, 1_500);
  await rolarDevagar(page, 3);
  await talvez('combos', async () => {
    await abrir(page, '/fornecedor/combos', 'load');
    await pausa(page, 1_500);
    await rolarDevagar(page, 3);
  });
  await navegacao(page).getByRole('link', { name: /Agora/ }).click();
  await expect(page).toHaveURL(/\/fornecedor\/agora/);
  await pausa(page, 2_000);

  const admin = await outraPessoaGravando(browser, info, 'admin');
  try {
    await entrar(admin.page, email('admin'));
    await abrir(admin.page, '/admin/metricas', 'load');
    await pausa(admin.page, 2_000);
    await rolarDevagar(admin.page, 3);
  } finally {
    await admin.fechar();
  }
});
