import { abrir, celular, email, entrar, expect, test } from './base';

test('organizador avalia um evento que já aconteceu', async ({ page }, info) => {
  // Muda dados da carga (cada avaliação vale uma vez): roda só no primeiro tamanho de tela.
  test.skip(celular(info), 'a avaliação é única por contratação; o fluxo é o mesmo nos dois tamanhos');
  await entrar(page, email('marina.alves'));
  await abrir(page, '/organizador/contratacoes', 'load');
  const links = page.locator('main a[href^="/organizador/contratacoes/"]');
  const n = await links.count();
  let avaliou = false;
  for (let i = 0; i < n && !avaliou; i++) {
    await abrir(page, (await links.nth(i).getAttribute('href'))!, 'load');
    const botao = page.getByRole('button', { name: 'Avaliar', exact: true });
    if (await botao.count()) {
      await botao.click();
      for (const nome of ['qualidade', 'pontualidade', 'comunicacao', 'cumpriuProposta', 'custoBeneficio']) {
        await page.locator(`label:has(input[name=${nome}][value="5"])`).click();
      }
      await page.getByLabel(/Comentário/).fill('Tudo certo, recomendo!');
      await page.getByRole('button', { name: 'Enviar avaliação' }).click();
      await expect(page.getByText('Tudo certo, recomendo!').first()).toBeVisible();
      avaliou = true;
    } else {
      await abrir(page, '/organizador/contratacoes', 'load');
    }
  }
  expect(avaliou, 'alguma contratação da carga de exemplo deveria aceitar avaliação').toBe(true);
});
