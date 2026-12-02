import { abrir, email, entrar, expect, test } from './base';

test.describe('Reputação nos dois sentidos (f11-01)', () => {
  test('cliente vê a própria nota no menu do topo e acessa Minha reputação', async ({ page }) => {
    await entrar(page, email('marina.alves'));

    // Própria nota visível no botão do avatar no cabeçalho (estilo Uber)
    const seloTopo = page.getByTestId('selo-nota-topo');
    await expect(seloTopo).toBeVisible();
    await expect(seloTopo).toContainText(/\d,\d/);

    // Abre o menu da conta e vê o selo completo + link para Minha reputação
    await page.getByTestId('botao-menu-conta').click();
    const seloMenu = page.getByTestId('selo-nota-menu');
    await expect(seloMenu).toBeVisible();
    await expect(seloMenu).toContainText(/avaliaç/);

    await page.getByRole('link', { name: 'Minha reputação' }).click();
    await expect(page).toHaveURL(/\/conta\/reputacao/);
    await expect(page.getByTestId('nota-reputacao-grande')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Distribuição de estrelas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Como melhorar sua reputação' })).toBeVisible();
  });

  test('fornecedor vê o selo de reputação do cliente na lista e no detalhe da solicitação', async ({
    page,
  }) => {
    await entrar(page, email('fornecedor001'));
    await abrir(page, '/fornecedor/solicitacoes', 'load');

    const seloLista = page.getByTestId('selo-nota-cliente').first();
    await expect(seloLista).toBeVisible();
    await expect(seloLista).toContainText(/(\d,\d|Novo)/);

    // Abre o detalhe da primeira solicitação recebida
    const primeiraSolicitacao = page.locator('main a[href^="/fornecedor/solicitacoes/"]').first();
    await primeiraSolicitacao.click();
    await expect(page).toHaveURL(/\/fornecedor\/solicitacoes\/[0-9a-f-]+/);

    const seloDetalhe = page.getByTestId('selo-nota-cliente-detalhe');
    await expect(seloDetalhe).toBeVisible();
    await expect(seloDetalhe).toContainText(/(\d,\d|Novo)/);
  });
});
