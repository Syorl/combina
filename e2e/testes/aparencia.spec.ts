import { abrir, criarOrganizador, email, entrar, expect, test } from './base';

test.describe('conta: aparência e dispositivos', () => {
  test('modo escuro persiste ao recarregar e o Sistema segue o aparelho', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    await page.getByRole('button', { name: /Menu da conta/ }).click();
    await page.getByRole('radio', { name: 'Escuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro');
    await page.keyboard.press('Escape');
    // O voltar do aparelho fecha o menu: a entrada dele no histórico é desfeita ao fechar; espera assentar antes de recarregar.
    await expect(page.getByRole('dialog', { name: 'Minha conta' })).toBeHidden();
    await page.waitForFunction(() => !window.history.state?.combinaFolha);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'escuro');

    await page.getByRole('button', { name: /Menu da conta/ }).click();
    await page.getByRole('radio', { name: 'Sistema' }).click();
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(20, 16, 28)'); // #14101c, papel escuro do redesign
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(246, 243, 250)'); // #f6f3fa, papel claro do redesign
  });

  test('dispositivos conectados: encerra a sessão de outro navegador', async ({ page, browser }) => {
    const conta = await criarOrganizador(page, 'dispositivos');
    const outro = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.251.0.1' } });
    const aba = await outro.newPage();
    await entrar(aba, conta);

    await abrir(page, '/conta/seguranca');
    const lista = page.locator('#dispositivos');
    await expect(lista.getByRole('listitem')).toHaveCount(2);
    await expect(lista.getByText('este aparelho')).toHaveCount(1);
    await lista.getByRole('button', { name: 'Encerrar', exact: true }).first().click();
    await page.getByRole('button', { name: /Confirmar: encerrar/ }).click();
    await expect(lista.getByRole('listitem')).toHaveCount(1);

    await aba.goto('/organizador/eventos');
    await expect(aba).toHaveURL(/\/auth\/login/);
    await outro.close();
  });
});
