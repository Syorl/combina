import { celular, email, entrar, expect, test } from './base';

/** f10-04: voltar claro no celular, migalhas com nomes no computador e saídas de emergência nos diálogos. */
test.describe('voltar, migalhas e saídas de emergência', () => {
  test('subpágina do evento: ← de 44 px no celular, migalhas com o nome do evento no computador', async ({ page }, info) => {
    await entrar(page, email('marina.alves'));
    await page.goto('/organizador/eventos');
    const evento = page.locator('main a[href^="/organizador/eventos/"]').filter({ hasNotText: /Novo|Criar/ }).first();
    const href = (await evento.getAttribute('href'))!.match(/^\/organizador\/eventos\/[0-9a-f-]{36}/)![0];
    await page.goto(href);
    const nome = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
    await page.goto(`${href}/orcamento`);
    await expect(page.getByRole('heading', { level: 1, name: /Orçamento/ })).toBeVisible();

    if (celular(info)) {
      // O cabeçalho secundário toma o lugar do global; o ← tem alvo de 44 px e sobe um nível.
      await expect(page.locator('header.cabecalho-global')).toBeHidden();
      const voltar = page.getByRole('link', { name: /^Voltar para / });
      await expect(voltar).toBeVisible();
      const caixa = await voltar.boundingBox();
      expect(caixa?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(caixa?.height ?? 0).toBeGreaterThanOrEqual(44);
      await voltar.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
    } else {
      const trilha = page.getByRole('navigation', { name: 'Você está em' });
      await expect(trilha.getByRole('link', { name: 'Meus eventos' })).toBeVisible();
      await expect(trilha.locator('[aria-current="page"]')).toHaveText('Orçamento');
      const doEvento = trilha.getByRole('link', { name: nome });
      await expect(doEvento).toBeVisible();
      await doEvento.focus();
      await expect(doEvento).toBeFocused();
      await doEvento.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
    }
  });

  test('detalhe da contratação: voltar como botão de 44 px', async ({ page }) => {
    await entrar(page, email('marina.alves'));
    await page.goto('/organizador/contratacoes');
    await page.locator('main a[href^="/organizador/contratacoes/"]').first().click();
    await expect(page).toHaveURL(/\/organizador\/contratacoes\/[0-9a-f-]{36}/);
    const voltar = page.getByRole('link', { name: 'Voltar às contratações' });
    await expect(voltar).toBeVisible();
    expect((await voltar.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('diálogo: ✕ de 44 px, Esc, clique no fundo e voltar do aparelho fecham sem sair da tela', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    const abrir = () => page.getByRole('button', { name: /Menu da conta/ }).click();
    const menu = page.getByRole('dialog', { name: 'Minha conta' });
    // Espera o histórico assentar depois de fechar (a entrada do diálogo é desfeita com history.back).
    const assentou = () => page.waitForFunction(() => !window.history.state?.combinaFolha);

    await abrir();
    const fechar = menu.getByRole('button', { name: 'Fechar' });
    // Mede depois da animação de entrada (a folha surge com escala 0,98 no computador).
    await expect.poll(async () => (await fechar.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    await expect.poll(async () => (await fechar.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await fechar.click();
    await expect(menu).toBeHidden();
    await assentou();

    await abrir();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await assentou();

    await abrir();
    await expect(menu).toBeVisible();
    // Canto de cima da tela: é o fundo (backdrop) do diálogo, fora da folha.
    await page.mouse.click(8, 8);
    await expect(menu).toBeHidden();
    await assentou();

    await abrir();
    await expect(menu).toBeVisible();
    await page.goBack();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/painel/);
    // A sessão continua: o Início segue na tela.
    await expect(page.getByRole('heading', { name: /Olá, Juliana/ })).toBeVisible();
  });

  test('busca global fecha com Esc e com o voltar do aparelho', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    await page.keyboard.press('Control+K');
    const busca = page.getByRole('dialog', { name: 'Buscar no Combina' });
    await expect(busca).toBeVisible();
    await expect(busca.getByRole('button', { name: 'Fechar busca' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(busca).toBeHidden();
    await page.waitForFunction(() => !window.history.state?.combinaFolha);
    await page.keyboard.press('Control+K');
    await expect(busca).toBeVisible();
    await page.goBack();
    await expect(busca).toBeHidden();
    await expect(page).toHaveURL(/\/painel/);
  });
});
