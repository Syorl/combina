import { CONTAS, celular, entrar, expect, test } from './base';

test.describe('Admin como painel de controle', () => {
  test('admin abre Atenção, filtra contratações em risco e baixa um CSV', async ({ page }, info) => {
    await entrar(page, CONTAS.admin);

    // A página inicial do admin é a caixa de entrada de atenção.
    await expect(page).toHaveURL(/\/admin\/atencao/);
    await expect(page.getByRole('heading', { name: 'Atenção', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Caixa de entrada' })).toBeVisible();

    // Navegação: barra lateral no computador, folha no celular.
    if (celular(info)) {
      await page.getByRole('button', { name: /Atenção/ }).click();
      await page.getByRole('dialog').getByRole('link', { name: /Contratações/ }).click();
    } else {
      await page.getByRole('navigation', { name: 'Áreas do admin' }).getByRole('link', { name: /Contratações/ }).click();
    }
    await expect(page).toHaveURL(/\/admin\/contratacoes/);

    await page.getByRole('navigation', { name: 'Filtrar por risco' }).getByRole('link', { name: 'Qualquer risco' }).click();
    await expect(page).toHaveURL(/risco=QUALQUER_RISCO/);
    await expect(page.getByRole('list', { name: 'Sinais de risco' }).first()).toBeVisible();

    // Financeiro abre com os cartões e o extrato.
    await page.goto('/admin/financeiro');
    await expect(page.getByText('Em custódia').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Extrato' })).toBeVisible();

    // Relatório CSV pelo BFF (sem expor o token).
    await page.goto('/admin/relatorios');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar CSV' }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });
});
