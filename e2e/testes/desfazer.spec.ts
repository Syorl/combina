import { abrir, celular, email, entrar, expect, test } from './base';

// Desktop e celular rodam ao mesmo tempo: cada projeto usa a sua conta para não mexer nos mesmos dados.

test.describe('desfazer em vez de confirmar (f10-05)', () => {
  test('desativar um serviço não abre diálogo: avisa com "Desfazer" e o desfazer reativa', async ({ page }, info) => {
    await entrar(page, email(celular(info) ? 'fornecedor002' : 'fornecedor001'));
    await abrir(page, '/fornecedor/servicos');
    const item = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Desativar' }) }).first();
    const titulo = (await item.locator('p').first().innerText()).split('·')[0].trim();
    await item.getByRole('button', { name: 'Desativar' }).click();

    // Sem modal bloqueante: só o aviso com o botão Desfazer.
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const aviso = page.getByRole('status').filter({ hasText: 'Serviço pausado' });
    await expect(aviso).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: titulo }).first().getByText('Inativo')).toBeVisible();

    await aviso.getByRole('button', { name: 'Desfazer' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: titulo }).first().getByText('Ativo', { exact: true })).toBeVisible();
  });

  test('remover dos favoritos: o cartão some na hora e "Desfazer" traz de volta', async ({ page }, info) => {
    await entrar(page, email(celular(info) ? 'marina.alves' : 'juliana.costa'));
    await abrir(page, '/organizador/favoritos');
    // Usa um favorito que já existe na carga de exemplo; se a conta não tiver nenhum, favorita um pelo marketplace.
    if ((await page.getByRole('button', { name: /^Remover .* dos favoritos$/ }).count()) === 0) {
      await abrir(page, '/organizador/marketplace');
      // Espera o POST da server action: o networkidle volta na hora e a navegação seguinte cancelaria o favorito.
      const salvo = page.waitForResponse((r) => r.request().method() === 'POST' && r.ok());
      await page.getByRole('button', { name: /^Favoritar / }).first().click();
      await salvo;
      await abrir(page, '/organizador/favoritos');
    }
    const botao = page.getByRole('button', { name: /^Remover .* dos favoritos$/ }).first();
    const nome = ((await botao.getAttribute('aria-label')) ?? '').replace(/^Remover /, '').replace(/ dos favoritos$/, '');
    const cartao = page.getByRole('heading', { name: nome });
    await expect(cartao).toBeVisible();

    await botao.click();
    // Sem modal bloqueante: o cartão some na hora e o aviso oferece "Desfazer".
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(cartao).toBeHidden();
    const aviso = page.getByRole('status').filter({ hasText: 'removido dos favoritos' });
    await expect(aviso).toBeVisible();

    await aviso.getByRole('button', { name: 'Desfazer' }).click();
    await expect(cartao).toBeVisible();
    // voltou a ser favorito de verdade (não só na tela)
    await page.waitForLoadState('networkidle');
    await abrir(page, '/organizador/favoritos');
    await expect(page.getByRole('heading', { name: nome })).toBeVisible();
  });
});
