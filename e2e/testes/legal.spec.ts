import { abrir, expect, test } from './base';

test.describe('páginas legais e aviso de cookies', () => {
  for (const [caminho, titulo] of [['/termos', 'Termos de uso'], ['/privacidade', 'Política de privacidade']] as const) {
    test(`${caminho} é pública, tem sumário com âncoras, vigência e aviso de projeto acadêmico`, async ({ page }) => {
      await abrir(page, caminho, 'load');
      await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
      await expect(page.getByText(/Versão \d+\.\d+ · em vigor desde/)).toBeVisible();
      await expect(page.getByRole('note')).toContainText(/acadêmico/i);
      const sumario = page.getByRole('navigation', { name: new RegExp(`Sumário: ${titulo}`) });
      const ultimo = sumario.getByRole('link').nth(-2); // o último link do sumário leva ao outro documento
      await ultimo.click();
      await expect(page).toHaveURL(/#[a-z-]+$/);
      await expect(page.locator(page.url().replace(/^.*(#.*)$/, '$1'))).toBeInViewport();
    });
  }

  test('a política cita o que o sistema faz: sem coordenadas guardadas e só cookies essenciais', async ({ page }) => {
    await abrir(page, '/privacidade', 'load');
    await expect(page.getByText(/não é guardada nem registrada/)).toBeVisible();
    await expect(page.getByText(/apenas cookies essenciais e de preferência/)).toBeVisible();
  });

  test('o aviso de cookies é informativo, dispensável e lembrado no aparelho', async ({ browser }) => {
    // Contexto limpo, sem a chave que os outros testes usam para esconder o aviso.
    const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.252.0.9' } });
    const page = await ctx.newPage();
    await abrir(page, '/termos');
    const aviso = page.getByRole('complementary', { name: 'Aviso de cookies' });
    await expect(aviso).toBeVisible();
    await expect(aviso.getByRole('link', { name: 'Privacidade', exact: true })).toHaveAttribute('href', '/privacidade#cookies');
    await aviso.getByRole('button', { name: 'Entendi' }).click();
    await expect(aviso).toBeHidden();
    await page.reload();
    await expect(aviso).toBeHidden();
    await ctx.close();
  });
});
