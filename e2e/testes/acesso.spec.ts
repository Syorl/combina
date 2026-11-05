import { abrir, alerta, celular, email, entrar, expect, SENHA, test } from './base';

test.describe('cadastro, login e sair', () => {
  test('cria a conta, entra no painel, sai e entra de novo', async ({ page }, info) => {
    const conta = `e2e-${Date.now()}-${info.project.name}@exemplo.combina.dev`;
    await abrir(page, '/auth/cadastro');
    await page.getByLabel('Nome', { exact: true }).fill('Pessoa de Teste');
    await page.getByLabel('E-mail').fill(conta);
    await page.getByLabel(/^Senha/).fill(SENHA);
    await page.getByRole('radiogroup', { name: 'Perfil' }).getByRole('radio', { name: 'Organizador' }).click();
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(new RegExp('/painel'));
    await expect(page.getByRole('heading', { name: /Olá, Pessoa/ })).toBeVisible();

    await page.getByRole('button', { name: /Menu da conta/ }).click();
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page).toHaveURL(/\/auth\/login/);

    await entrar(page, conta);
    await expect(page.getByRole('heading', { name: /Olá, Pessoa/ })).toBeVisible();
  });

  test('o cadastro exige aceitar os termos e a política', async ({ page }, info) => {
    await abrir(page, '/auth/cadastro');
    await page.getByLabel('Nome', { exact: true }).fill('Sem Aceite');
    await page.getByLabel('E-mail').fill(`e2e-sem-aceite-${Date.now()}-${info.project.name}@exemplo.combina.dev`);
    await page.getByLabel(/^Senha/).fill(SENHA);
    const aceite = page.getByLabel(/Li e aceito/);
    await expect(aceite).not.toBeChecked();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    // O navegador barra o envio: continua no cadastro e a caixa fica inválida.
    await expect(page).toHaveURL(new RegExp('/auth/cadastro'));
    await expect(aceite).toHaveJSProperty('validity.valueMissing', true);
    await expect(page.getByRole('link', { name: 'Termos de uso' }).first()).toHaveAttribute('href', '/termos');
    await aceite.check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(new RegExp('/painel'));
  });

  test('senha errada mostra o erro e não entra', async ({ page }) => {
    await abrir(page, '/auth/login');
    await page.getByLabel('E-mail').fill(email('marina.alves'));
    await page.getByLabel('Senha', { exact: true }).fill('senha-errada-123');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(alerta(page)).toContainText(/incorret/i);
    await expect(page).toHaveURL(/\/auth\/login/);
  });

  test('a barra de navegação segue o tamanho da tela', async ({ page }, info) => {
    await entrar(page, email('marina.alves'));
    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    if (celular(info)) {
      const barra = nav.last();
      await expect(barra.getByRole('link')).toHaveCount(5);
      for (const nome of ['Início', 'Eventos', 'Buscar', 'Conversas', 'Conta']) await expect(barra.getByRole('link', { name: new RegExp(nome) })).toBeVisible();
    } else {
      await expect(nav.first().getByRole('link', { name: /Conversas/ })).toBeVisible();
    }
  });
});
