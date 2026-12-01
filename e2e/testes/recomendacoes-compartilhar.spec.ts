import { abrir, expect, test } from './base';

test.describe('Recomendações e cartões para compartilhar', () => {
  test('loja pública mostra "quem contratou também contratou" e botão de compartilhar funcional', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    // 1. Navega para a vitrine pública de uma cidade com fornecedores
    await abrir(page, '/fornecedores/ba/salvador', 'load');

    const lojas = page.locator('main a[href*="/fornecedores/loja/"]');
    const totalLojas = await lojas.count();
    expect(totalLojas).toBeGreaterThan(0);

    // 2. Abre a loja do primeiro fornecedor
    const hrefLoja = await lojas.first().getAttribute('href');
    expect(hrefLoja).toMatch(/\/fornecedores\/loja\//);
    await abrir(page, hrefLoja!, 'load');
    await expect(page).toHaveURL(/\/fornecedores\/loja\//);

    // 3. Verifica o botão de compartilhar
    const botaoCompartilhar = page.getByTestId('botao-compartilhar');
    await expect(botaoCompartilhar).toBeVisible();

    // Clica no botão de compartilhar e verifica o feedback
    await botaoCompartilhar.click();
    await expect(page.getByText('Link copiado!')).toBeVisible();

    // 4. Verifica a seção de recomendações "Quem contratou ... também contratou"
    const secaoQuemContratou = page.getByTestId('secao-quem-contratou');
    await expect(secaoQuemContratou).toBeVisible();
    await expect(page.getByRole('heading', { name: /Quem contratou .* também contratou/i })).toBeVisible();

    // Verifica que os cards de recomendação têm links válidos para outras lojas
    const cardsRecomendados = secaoQuemContratou.locator('a[href*="/fornecedores/loja/"]');
    expect(await cardsRecomendados.count()).toBeGreaterThan(0);
  });

  test('rotas de imagem OG respondem 200 com content-type image/png', async ({ page }) => {
    // 1. Obtém o id de uma loja válida navegando até a vitrine
    await abrir(page, '/fornecedores/ba/salvador', 'load');
    const primeiraLoja = page.locator('main a[href*="/fornecedores/loja/"]').first();
    const href = await primeiraLoja.getAttribute('href');
    const idLoja = href?.split('/').pop() ?? 'f-1';

    // 2. Testa a rota OG da loja (arquivos de convenção e API)
    const respostaOgLoja = await page.request.get(`/fornecedores/loja/${idLoja}/opengraph-image`);
    expect(respostaOgLoja.status()).toBe(200);
    expect(respostaOgLoja.headers()['content-type']).toContain('image/png');

    // 3. Testa a rota da imagem OG de API direta para a loja
    const respostaApiOgLoja = await page.request.get(`/api/og/loja/${idLoja}`);
    expect(respostaApiOgLoja.status()).toBe(200);
    expect(respostaApiOgLoja.headers()['content-type']).toContain('image/png');

    // 4. Testa a rota OG do convite da galera
    const respostaOgConvite = await page.request.get('/agora/convite/galera-e2e/opengraph-image');
    expect(respostaOgConvite.status()).toBe(200);
    expect(respostaOgConvite.headers()['content-type']).toContain('image/png');

    // 5. Testa a rota OG do cardápio do Agora
    const respostaOgAgora = await page.request.get(`/api/og/agora/${idLoja}`);
    expect(respostaOgAgora.status()).toBe(200);
    expect(respostaOgAgora.headers()['content-type']).toContain('image/png');

    // 6. Testa a rota OG do convite público do evento (f9-01)
    const respostaOgConviteEvento = await page.request.get('/convite/convite123/opengraph-image');
    expect(respostaOgConviteEvento.status()).toBe(200);
    expect(respostaOgConviteEvento.headers()['content-type']).toContain('image/png');
  });
});
