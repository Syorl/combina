import { CONTAS, celular, entrar, expect, test } from './base';

test.describe('Admin Combina Agora', () => {
  test('admin vê pedidos ao vivo e pausa um fornecedor no Combina Agora', async ({ page }, info) => {
    await entrar(page, CONTAS.admin);

    // Navega para a seção Agora
    if (celular(info)) {
      // Casca nova (f11-03a): barra inferior com o atalho direto para o Agora.
      await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Agora', exact: true }).click();
    } else {
      await page.getByRole('navigation', { name: 'Áreas do admin' }).getByRole('link', { name: /Agora/ }).click();
    }

    await expect(page).toHaveURL(/\/admin\/agora/);
    await expect(page.getByRole('heading', { name: 'Combina Agora', level: 1 })).toBeVisible();

    // Verifica que as abas estão visíveis
    await expect(page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Ao vivo' })).toBeVisible();
    await expect(page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Métricas' })).toBeVisible();
    await expect(page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Qualidade' })).toBeVisible();
    await expect(page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Exportação' })).toBeVisible();

    // Verifica painel ao vivo com os contadores e seções
    await expect(page.getByText('Fornecedores abertos', { exact: true })).toBeVisible();
    await expect(page.getByText('Pedidos hoje', { exact: true })).toBeVisible();

    // Se houver fornecedor aberto, testa pausar
    const botaoPausar = page.getByRole('button', { name: 'Pausar Agora' }).first();
    if (await botaoPausar.isVisible()) {
      await botaoPausar.click();
      const inputMotivo = page.getByPlaceholder(/Atraso reincidente/i);
      await expect(inputMotivo).toBeVisible();
      await inputMotivo.fill('Pausa preventiva para verificação de qualidade');
      await page.getByRole('button', { name: 'Confirmar e pausar Agora' }).click();
      await expect(page.getByText(/pausado no Combina Agora|Pausando/i)).toBeVisible();
    }

    // Navega para aba Métricas e confere mapa de calor SVG
    await page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Métricas' }).click();
    await expect(page).toHaveURL(/aba=metricas/);
    await expect(page.getByRole('heading', { name: 'Mapa de calor por bairro' })).toBeVisible();

    // Navega para aba Qualidade
    await page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Qualidade' }).click();
    await expect(page).toHaveURL(/aba=qualidade/);
    await expect(page.getByRole('heading', { name: /Fornecedores com alta recusa/i })).toBeVisible();

    // Navega para aba Exportação
    await page.getByLabel('Abas do painel Combina Agora').getByRole('link', { name: 'Exportação' }).click();
    await expect(page).toHaveURL(/aba=exportar/);
    await expect(page.getByRole('link', { name: 'Baixar CSV de Pedidos' })).toBeVisible();
  });
});
