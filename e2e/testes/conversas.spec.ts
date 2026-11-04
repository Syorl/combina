import { abrir, celular, email, entrar, expect, test } from './base';

test.describe('caixa de Conversas', () => {
  test('lista, busca, filtros e abertura de uma conversa', async ({ page }, info) => {
    await entrar(page, email('marina.alves'));
    await abrir(page, '/conversas', 'load');
    const lista = page.getByRole('region', { name: 'Lista de conversas' });
    await expect(lista.getByRole('link').first()).toBeVisible();
    const total = await lista.getByRole('link').count();
    expect(total).toBeGreaterThanOrEqual(1);

    // Busca pelo nome do primeiro contato
    const nome = (await lista.getByRole('link').first().locator('span.truncate').first().innerText()).trim();
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill(nome);
    await expect(lista.getByRole('link').first()).toContainText(nome);
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill('zzzz-sem-resultado');
    await expect(lista.getByText(/Nada encontrado/)).toBeVisible();
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill('');

    // Filtros
    await lista.getByRole('button', { name: 'Arquivadas' }).click();
    await expect(lista.getByRole('button', { name: 'Arquivadas' })).toHaveAttribute('aria-pressed', 'true');
    await lista.getByRole('button', { name: 'Todas', exact: true }).click();

    // Abrir uma conversa: no celular ela ocupa a tela com voltar; no computador abre na coluna da direita
    await lista.getByRole('link').first().click();
    await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}/);
    const conversa = page.getByRole('region', { name: 'Conversa', exact: true });
    await expect(conversa.getByLabel('Nova mensagem')).toBeVisible();
    if (celular(info)) {
      await expect(lista).toBeHidden();
      await page.getByRole('link', { name: 'Voltar para as conversas' }).click();
      await expect(page).toHaveURL(/\/conversas$/);
      await expect(lista).toBeVisible();
    } else {
      await expect(lista).toBeVisible();
    }
  });

});
