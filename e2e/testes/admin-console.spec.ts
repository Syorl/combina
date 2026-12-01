import { CONTAS, celular, entrar, expect, test } from './base';

test.describe('Admin como painel de controle', () => {
  test('admin abre Atenção, filtra contratações em risco e baixa um CSV', async ({ page }, info) => {
    await entrar(page, CONTAS.admin);

    // A página inicial do admin é a caixa de entrada de atenção.
    await expect(page).toHaveURL(/\/admin\/atencao/);
    await expect(page.getByRole('heading', { name: 'Atenção', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Caixa de entrada' })).toBeVisible();

    // Navegação: barra lateral no computador; no celular, o "Mais" da barra inferior abre todas as áreas numa folha.
    if (celular(info)) {
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Mais' }).click();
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

  test('admin abre fichas 360, qualidade, configurações, comunicados, catálogo, LGPD e saúde', async ({ page }) => {
    await entrar(page, CONTAS.admin);

    // Ficha 360 do usuário, a partir da lista.
    await page.goto('/admin/usuarios');
    await page.getByRole('link', { name: 'Abrir ficha completa' }).first().click();
    await expect(page).toHaveURL(/\/admin\/usuarios\/[0-9a-f-]{36}/);
    await expect(page.getByRole('heading', { name: 'Conta' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Sessões ativas/ })).toBeVisible();

    // Ficha 360 do fornecedor.
    await page.goto('/admin/fornecedores?status=APROVADO');
    await page.getByRole('link', { name: 'Abrir ficha completa' }).first().click();
    await expect(page).toHaveURL(/\/admin\/fornecedores\/[0-9a-f-]{36}/);
    await expect(page.getByRole('heading', { name: 'Cadastro' })).toBeVisible();

    // Qualidade com alertas e filtro.
    await page.goto('/admin/qualidade');
    await expect(page.getByRole('heading', { name: 'Qualidade', level: 1 })).toBeVisible();
    await page.getByRole('navigation', { name: 'Filtrar por alerta' }).getByRole('link', { name: 'Com algum alerta' }).click();
    await expect(page).toHaveURL(/alerta=true/);

    // Configurações: valor fora da faixa é barrado; valor válido pede confirmação.
    await page.goto('/admin/configuracoes');
    const sinal = page.getByLabel('Sinal padrão');
    await sinal.fill('90');
    await page.getByRole('button', { name: 'Revisar alterações' }).click();
    await expect(page.getByText('Use um valor entre 30 e 50.')).toBeVisible();
    await sinal.fill('40');
    await page.getByRole('button', { name: 'Revisar alterações' }).click();
    await expect(page.getByText('Nenhum valor foi alterado.')).toBeVisible();

    // Comunicados, catálogo, LGPD e saúde abrem.
    await page.goto('/admin/comunicados');
    await expect(page.getByRole('heading', { name: 'Novo comunicado' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Histórico' })).toBeVisible();
    await page.goto('/admin/catalogo');
    await expect(page.getByRole('heading', { name: 'Categorias', exact: true })).toBeVisible();
    await page.goto('/admin/lgpd');
    await expect(page.getByRole('heading', { name: 'LGPD', level: 1 })).toBeVisible();
    await page.goto('/admin/saude');
    await expect(page.getByRole('heading', { name: 'Situação geral' })).toBeVisible();
    await expect(page.getByText('Banco de dados')).toBeVisible();
  });
});
