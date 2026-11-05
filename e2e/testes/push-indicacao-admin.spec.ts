import { abrir, criarOrganizador, email, entrar, expect, test } from './base';

test.describe('push na conta, convite de indicação e painel de métricas do admin', () => {
  test('liga e desliga as notificações push em /conta/notificacoes', async ({ page }) => {
    await criarOrganizador(page, 'push');
    await abrir(page, '/conta/notificacoes');

    const interruptorPush = page.getByRole('switch', { name: 'Notificações push neste aparelho' });
    // O input é invisível (sr-only) e a trilha desenhada por cima recebe o clique: clica-se no rótulo, como a pessoa faz.
    const rotuloPush = page.locator('label').filter({ has: interruptorPush });
    await expect(interruptorPush).not.toBeChecked();
    await expect(page.getByText('Desativado neste aparelho')).toBeVisible();

    // Liga o push neste aparelho
    await rotuloPush.click();
    await expect(interruptorPush).toBeChecked();
    await expect(page.getByText('Ativo neste aparelho')).toBeVisible();

    // Persiste após recarregar
    await page.reload({ waitUntil: 'networkidle' });
    await expect(interruptorPush).toBeChecked();
    await expect(page.getByText('Ativo neste aparelho')).toBeVisible();

    // Desliga o push neste aparelho
    await rotuloPush.click();
    await expect(interruptorPush).not.toBeChecked();
    await expect(page.getByText('Desativado neste aparelho')).toBeVisible();
  });

  test('exibe a seção "Convide e ganhe R$ 50" em /conta com código e link de convite', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    await abrir(page, '/conta');

    await expect(page.getByRole('heading', { name: 'Convide e ganhe R$ 50' })).toBeVisible();
    const codigoElemento = page.getByTestId('codigo-indicacao');
    await expect(codigoElemento).toBeVisible();
    const codigo = (await codigoElemento.innerText()).trim();
    expect(codigo).toMatch(/^[A-Z0-9]{6,12}$/);

    const campoLink = page.getByLabel('Link de cadastro com seu código');
    await expect(campoLink).toHaveValue(new RegExp(`/auth/cadastro\\?indicacao=${codigo}$`));

    await page.getByRole('button', { name: 'Copiar código' }).click();
    await expect(page.getByRole('button', { name: 'Código copiado!' })).toBeVisible();
  });

  test('painel do admin exibe métricas, gráficos e alterna o período', async ({ page }) => {
    await entrar(page, email('admin'));
    await page.goto('/admin/metricas');

    await expect(page.getByRole('heading', { name: 'Métricas da plataforma' })).toBeVisible();
    await expect(page.getByText('Valor em custódia')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Evolução no período' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Categorias mais procuradas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cidades com mais eventos' })).toBeVisible();

    const seletorPeriodo = page.getByRole('group', { name: 'Período das métricas' });
    await expect(seletorPeriodo.getByRole('link', { name: '30 dias' })).toHaveAttribute('aria-current', 'page');

    await seletorPeriodo.getByRole('link', { name: '90 dias' }).click();
    await expect(page).toHaveURL(/periodo=90d/);
    await expect(seletorPeriodo.getByRole('link', { name: '90 dias' })).toHaveAttribute('aria-current', 'page');
  });
});
