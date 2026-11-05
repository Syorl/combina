import { abrir, celular, email, expect, SENHA, test } from './base';

test.describe('entrar e criar conta em popup', () => {
  test('por cima da página atual: Esc fecha e volta; as abas trocam sem fechar', async ({ page }) => {
    await abrir(page, '/', 'load');
    await page.getByRole('link', { name: 'Entrar', exact: true }).first().click();
    const popup = page.getByRole('dialog', { name: 'Entrar' });
    await expect(popup).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login/);
    // A página de trás continua montada (só desfocada).
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await expect(popup.getByLabel('E-mail')).toBeFocused();

    await popup.getByRole('tab', { name: 'Criar conta' }).click();
    await expect(page.getByRole('dialog', { name: 'Criar conta' })).toBeVisible();
    await expect(page.getByLabel(/Li e aceito/)).toBeVisible();
    await page.getByRole('tab', { name: 'Entrar' }).click();
    await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
    await expect(page.getByRole('dialog', { name: 'Recuperar senha' })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar ao login' }).click();
    await expect(page.getByRole('dialog', { name: 'Entrar' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page).toHaveURL(new RegExp('^[^#?]*/$'));
  });

  test('acesso direto pela URL mostra o popup sobre o cenário e "mostrar senha" funciona', async ({ page }) => {
    await abrir(page, '/auth/login');
    const popup = page.getByRole('dialog', { name: 'Entrar' });
    await expect(popup).toBeVisible();
    const senha = popup.getByLabel('Senha', { exact: true });
    await expect(senha).toHaveAttribute('type', 'password');
    await popup.getByRole('button', { name: 'Mostrar a senha' }).click();
    await expect(senha).toHaveAttribute('type', 'text');
    await popup.getByRole('button', { name: 'Ocultar a senha' }).click();
    await expect(senha).toHaveAttribute('type', 'password');
  });

  test('voltar para fora do site é ignorado (sem open redirect)', async ({ page }) => {
    for (const externo of ['https://externo.exemplo/roubo', '//externo.exemplo/roubo', '/auth/login']) {
      await abrir(page, `/auth/login?voltar=${encodeURIComponent(externo)}`);
      await page.getByLabel('E-mail').fill(email('carlos.mendonca'));
      await page.getByLabel('Senha', { exact: true }).fill(SENHA);
      await page.getByRole('button', { name: 'Entrar', exact: true }).last().click();
      await expect(page).toHaveURL(new RegExp('^http://localhost:3300/painel$'));
      await page.context().clearCookies();
    }
  });

  test('visitante favorita na loja pública, entra no popup e volta com a loja favoritada', async ({ page }, info) => {
    // Uma loja e uma conta por tamanho de tela, para os dois projetos não disputarem o mesmo favorito.
    const indice = celular(info) ? 1 : 0;
    const conta = celular(info) ? 'carlos.mendonca' : 'juliana.costa';
    await abrir(page, '/fornecedores/ba/lauro-de-freitas', 'load');
    const lojas = page.locator('main a[href*="/fornecedores/loja/"]');
    await lojas.nth(indice * 2).click();
    await expect(page).toHaveURL(/\/fornecedores\/loja\//);
    const idLoja = page.url().split('/').pop()!;

    await page.getByRole('link', { name: 'Favoritar' }).click();
    const popup = page.getByRole('dialog', { name: 'Entrar' });
    await expect(popup).toBeVisible();
    await expect(page.getByRole('link', { name: 'Favoritar' })).toBeAttached(); // a loja segue por trás do popup

    await popup.getByLabel('E-mail').fill(email(conta));
    await popup.getByLabel('Senha', { exact: true }).fill(SENHA);
    await popup.getByRole('button', { name: 'Entrar', exact: true }).last().click();

    // Volta para a loja já dentro da conta, com o favorito concluído e o parâmetro limpo.
    await expect(page).toHaveURL(new RegExp(`/organizador/marketplace/${idLoja}$`));
    await expect(page.getByRole('button', { name: /^Remover .* dos favoritos/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('o link de convite (?indicacao=) segue junto no cadastro e código inválido é ignorado', async ({ page }) => {
    await abrir(page, '/auth/cadastro?indicacao=abc123');
    await expect(page.locator('input[name="indicacao"]')).toHaveValue('ABC123');
    await abrir(page, '/auth/cadastro?indicacao=%3Cscript%3E');
    await expect(page.locator('input[name="indicacao"]')).toHaveValue('');
  });
});
