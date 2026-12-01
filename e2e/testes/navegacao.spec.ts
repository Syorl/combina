import { abrir, celular, email, entrar, expect, test } from './base';

test.describe('popup de localização e carrosséis', () => {
  test('a cidade é escolhida num popup sobre a tela atual; Esc volta sem perder o lugar', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    await page.getByRole('link', { name: /Escolher cidade|Local:/ }).first().click();
    const popup = page.getByRole('dialog', { name: 'Onde será o seu evento?' });
    await expect(popup).toBeVisible();
    await expect(page).toHaveURL(/\/localizacao/);
    // A tela de trás continua montada, só desfocada.
    await expect(page.getByRole('heading', { name: /Olá, Juliana/ })).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(page).toHaveURL(/\/painel/);

    await page.getByRole('link', { name: /Escolher cidade|Local:/ }).first().click();
    await page.getByRole('combobox', { name: 'Cidade' }).fill('Salvador');
    await page.getByRole('option').first().click();
    await page.getByLabel('Bairro (opcional)').fill('Barra');
    await page.getByRole('button', { name: /^Usar Salvador/ }).click();
    await expect(page).toHaveURL(/\/painel/);
    await expect(popup).toBeHidden();
    await expect(page.getByRole('link', { name: /Local: (.+, )?Salvador, BA/ })).toBeVisible();
  });

  test('acesso direto à URL mostra o mesmo popup, com botão para sair', async ({ page }) => {
    await entrar(page, email('juliana.costa'));
    await abrir(page, '/localizacao?voltar=/painel');
    await expect(page.getByRole('dialog', { name: 'Onde será o seu evento?' })).toBeVisible();
    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(page).toHaveURL(/\/painel/);
  });

  test('carrossel da vitrine do Início: setas e teclado', async ({ page }, info) => {
    await entrar(page, email('juliana.costa'));
    await page.getByRole('link', { name: /Escolher cidade|Local:/ }).first().click();
    await page.getByRole('combobox', { name: 'Cidade' }).fill('Salvador');
    await page.getByRole('option').first().click();
    await page.getByRole('button', { name: /^Usar Salvador/ }).click();
    await expect(page).toHaveURL(/\/painel/);

    const lista = page.getByRole('list', { name: /^(Em destaque perto de você|Mais bem avaliados)$/ });
    await expect(lista).toBeVisible();
    const rolagem = () => lista.evaluate((e) => e.scrollLeft);
    if (celular(info)) {
      // No celular o dedo desliza; não há setas.
      await expect(page.getByRole('button', { name: /^Próximos:/ })).toHaveCount(0);
      return;
    }
    await lista.hover();
    await page.getByRole('button', { name: /^Próximos: (Em destaque|Mais bem)/ }).click();
    await expect.poll(rolagem).toBeGreaterThan(50);
    await expect(page.getByRole('button', { name: /^Anteriores:/ })).toBeVisible();
    await lista.focus();
    // Espera a rolagem suave das setas terminar antes de medir (senão `antes` pega o meio da animação).
    let antes = await rolagem();
    await expect.poll(async () => { const v = await rolagem(); const parou = v === antes; antes = v; return parou; }, { intervals: [150] }).toBe(true);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(rolagem).toBeLessThan(antes);
  });
});
