import { celular, email, entrar, expect, test } from './base';

/** Sacola de exemplo gravada direto no aparelho (o cardápio do Agora chega em outra tarefa). */
const SACOLA = {
  fornecedor: { id: 'f-e2e', nome: 'Doces da Ana', href: '/organizador/marketplace' },
  itens: [{ id: 'brigadeiro', nome: 'Brigadeiro gourmet', preco: 49.9, quantidade: 2 }],
};

test.describe('navegação no estilo dos apps de entrega', () => {
  test('celular: barra inferior com 5 itens, some ao rolar para baixo e volta ao subir', async ({ page }, info) => {
    test.skip(!celular(info), 'barra inferior só existe no celular');
    await entrar(page, email('juliana.costa'));
    const barra = page.getByRole('navigation', { name: 'Navegação principal' }).last();
    await expect(barra.getByRole('link')).toHaveCount(5);
    for (const nome of ['Início', 'Agora', 'Busca', 'Pedidos', 'Perfil']) {
      const item = barra.getByRole('link', { name: new RegExp(nome) });
      await expect(item).toBeVisible();
      // Alvo de toque de pelo menos 44 px.
      expect((await item.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await expect(barra.getByRole('link', { name: /Início/ })).toHaveAttribute('aria-current', 'page');
    // No Início, o topo mostra o bairro com seta e a busca grande.
    await expect(page.getByRole('link', { name: /Escolher cidade|Local:/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Buscar fornecedor, evento ou contratação/ }).first()).toBeVisible();

    // Página longa o bastante para não chegar ao fim (no fim a barra volta de propósito).
    await page.evaluate(() => (document.body.style.minHeight = '4000px'));
    await page.evaluate(() => window.scrollBy(0, 600));
    await expect(barra).toHaveAttribute('data-oculta', '');
    await page.evaluate(() => window.scrollBy(0, -300));
    await expect(barra).not.toHaveAttribute('data-oculta', '');

    await barra.getByRole('link', { name: /Pedidos/ }).click();
    await expect(page).toHaveURL(/\/organizador\/pedidos/);
    await expect(page.getByRole('heading', { name: 'Pedidos', level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Situação dos pedidos' }).getByRole('link', { name: /Em andamento/ })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: /Histórico/ }).click();
    await expect(page).toHaveURL(/aba=historico/);
  });

  test('computador: topo com logo, bairro, busca no centro, sino, sacola e avatar; sem barra inferior', async ({ page }, info) => {
    test.skip(celular(info), 'topo completo só no computador');
    await entrar(page, email('juliana.costa'));
    const topo = page.getByRole('banner');
    await expect(topo.getByRole('link', { name: /Combina, ir para o início/ })).toBeVisible();
    await expect(topo.getByRole('link', { name: /Escolher cidade|Local:/ })).toBeVisible();
    await expect(topo.getByRole('link', { name: /Notificações/ })).toBeVisible();
    await expect(topo.getByRole('button', { name: /Sacola/ })).toBeVisible();
    await expect(topo.getByRole('button', { name: /Menu da conta/ })).toBeVisible();
    // A barra inferior existe só no celular (getByRole ignora o que está oculto: procura pela classe).
    await expect(page.locator('nav.barra-inferior')).toBeHidden();

    await topo.getByRole('button', { name: /Buscar fornecedor, evento ou contratação/ }).click();
    const busca = page.getByRole('dialog', { name: 'Buscar no Combina' });
    await expect(busca).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(busca).toBeHidden();
  });

  test('sacola: aparece com item, remove com desfazer e some quando fica vazia', async ({ page }, info) => {
    await entrar(page, email('juliana.costa'));
    await page.evaluate((s) => localStorage.setItem('combina:sacola-v1', JSON.stringify(s)), SACOLA);
    await page.reload();

    const abrir = celular(info) ? page.getByRole('button', { name: /Ver sacola/ }) : page.getByRole('banner').getByRole('button', { name: /Sacola, 2 itens/ });
    await expect(abrir).toBeVisible();
    if (celular(info)) await expect(abrir).toContainText(/2 itens • R\$\s?99,80/);
    await abrir.click();

    const painel = page.getByRole('dialog', { name: 'Sua sacola' });
    await expect(painel).toBeVisible();
    await expect(painel.getByRole('list', { name: 'Itens da sacola' })).toContainText('Brigadeiro gourmet');
    await painel.getByRole('button', { name: 'Tirar um Brigadeiro gourmet' }).click();
    await painel.getByRole('button', { name: 'Remover Brigadeiro gourmet' }).click();
    await expect(painel.getByText('A sacola está vazia')).toBeVisible();

    // Desfazer em vez de confirmar: o item volta.
    await painel.getByRole('button', { name: 'Desfazer' }).click();
    await expect(painel.getByRole('list', { name: 'Itens da sacola' })).toContainText('Brigadeiro gourmet');
    await painel.getByRole('button', { name: 'Remover Brigadeiro gourmet' }).click();
    await expect(painel.getByText('A sacola está vazia')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(painel).toBeHidden();
    if (celular(info)) await expect(page.getByRole('button', { name: /Ver sacola/ })).toHaveCount(0);
    else await expect(page.getByRole('banner').getByRole('button', { name: 'Sacola vazia' })).toBeVisible();
  });

  test('o voltar do aparelho fecha a folha sem sair da tela', async ({ page }, info) => {
    await entrar(page, email('juliana.costa'));
    await page.evaluate((s) => localStorage.setItem('combina:sacola-v1', JSON.stringify(s)), SACOLA);
    await page.reload();
    const painel = page.getByRole('dialog', { name: 'Sua sacola' });
    const abrirSacola = () => (celular(info) ? page.getByRole('button', { name: /Ver sacola/ }) : page.getByRole('banner').getByRole('button', { name: /Sacola, 2 itens/ })).click();

    await abrirSacola();
    await expect(painel).toBeVisible();
    await page.goBack();
    await expect(painel).toBeHidden();
    await expect(page).toHaveURL(/\/painel/);

    // Link dentro da folha navega normalmente e o voltar não reabre a folha.
    await abrirSacola();
    await painel.getByRole('link', { name: /Continuar o pedido/ }).click();
    await expect(page).toHaveURL(/\/organizador\/marketplace/);
    await expect(painel).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/\/painel/);
    await expect(painel).toBeHidden();
  });
});
