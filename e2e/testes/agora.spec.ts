import { abrir, email, entrar, expect, test } from './base';

/**
 * Combina Agora (f8-04), de ponta a ponta com o modo demo da API (AGORA_DEMO=1): os fornecedores `demo` da carga
 * aceitam sozinhos em poucos segundos e avançam o status a cada ~10 s. Roda em 1280 e 375 px.
 * frase → combo → cardápio → carrinho → pedido → aceite → acompanhamento até concluído → avaliação (+ itens).
 */
test('cliente pede pelo Agora e acompanha até concluir', async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, email('marina.alves'));

  // Entrada pelo início logado.
  // Início no formato da f9-07: a categoria redonda "Agora" abre o Combina Agora.
  await page.getByRole('list', { name: 'Categorias' }).getByRole('link', { name: 'Agora', exact: true }).click();
  await expect(page).toHaveURL(/\/agora/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pra agora.' })).toBeVisible();

  // Frase → rascunho editável.
  await page.getByLabel('O que você quer agora?').fill('pizza e cerveja pra 8, aqui em casa, em 1 hora');
  await page.getByRole('button', { name: 'Montar' }).click();
  const rascunho = page.getByRole('region', { name: 'Rascunho do pedido' });
  await expect(rascunho.getByText('Entendi assim. Confere?')).toBeVisible();
  await expect(rascunho.getByRole('button', { name: /Comida/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(rascunho.getByLabel('Pessoas')).toHaveValue('8');

  // Combo pronto: filtra e ajusta a calculadora.
  await page.getByRole('button', { name: /Resenha em casa/ }).click();
  await expect(page).toHaveURL(/combo=resenha-em-casa/);
  await expect(page.getByRole('heading', { name: 'Quanto pedir?' })).toBeVisible();

  // Abertos perto → cardápio de um fornecedor (o radar também aparece).
  const abertos = page.locator('#abertos');
  await abertos.getByRole('tab', { name: 'Radar' }).click();
  await expect(abertos.locator('a[href^="/agora/fornecedores/"]').first()).toBeVisible();
  await abertos.getByRole('tab', { name: 'Lista' }).click();
  // Sem filtro de categoria, e um fornecedor demo da carga (seed-agora) pelo nome: só eles aceitam sozinhos.
  await abertos.getByRole('link', { name: 'Tudo', exact: true }).click();
  await abertos.locator('a[href^="/agora/fornecedores/"]').filter({ hasText: /Pizzaria Napolitana|Smash & Co|Gelo Cristal/ }).first().click();
  await expect(page).toHaveURL(/\/agora\/fornecedores\//);
  await expect(page.getByRole('heading', { name: 'Cardápio de hoje' })).toBeVisible();

  // Sacola: o + abre o item numa folha (quantidade e observação), "Adicionar • R$" põe na sacola;
  // o − / + do cartão ajusta; "Revisar e pedir" fica fixo embaixo no celular e ao lado no computador.
  await page.getByRole('button', { name: /^Adicionar / }).first().click();
  const item = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: /^Adicionar •/ }) });
  await expect(item).toBeVisible();
  await item.getByLabel(/Alguma observação/).fill('sem cebola');
  await item.getByRole('button', { name: /^Adicionar •/ }).click();
  await expect(item).toBeHidden();
  await page.getByRole('button', { name: /^Mais um / }).first().click();
  await page.getByRole('button', { name: /Revisar e pedir/ }).click();
  const folha = page.getByRole('dialog', { name: 'Finalizar pedido' });
  await expect(folha).toBeVisible();
  const retirada = folha.getByRole('radio', { name: 'Retirada' });
  if (await retirada.count()) await retirada.click();
  const endereco = folha.getByLabel('Endereço de entrega');
  if (await endereco.count()) await endereco.fill('Rua das Flores, 123, ap. 4');
  await folha.getByRole('button', { name: /^Fazer pedido/ }).click();

  // Acompanhamento ao vivo: aguardando → aceito (demo) → … → concluído.
  await expect(page).toHaveURL(/\/agora\/pedidos\/[0-9a-f-]{36}/);
  await expect(page.getByRole('heading', { name: 'Aguardando o fornecedor' }).or(page.getByText('Aceito', { exact: true }).first())).toBeVisible();
  await expect(page.locator('[aria-current="step"]').or(page.getByText('Pedido concluído'))).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('status', { name: 'Pedido concluído' })).toBeVisible({ timeout: 120_000 });

  // Avaliação de 10 segundos e, depois, os itens.
  await page.getByRole('radiogroup', { name: 'Sua nota' }).getByRole('radio', { name: '5 estrelas' }).click();
  await page.getByRole('button', { name: 'Pontual' }).click();
  await page.getByRole('button', { name: 'Enviar avaliação' }).click();
  await expect(page.getByRole('heading', { name: 'E os itens?' })).toBeVisible();
  await page.getByRole('radio', { name: '5 estrelas' }).first().click();
  await page.getByRole('button', { name: 'Enviar notas dos itens' }).click();
  await expect(page.getByText(/Avaliação enviada/)).toBeVisible();

  // Meus pedidos Agora mostra o pedido concluído.
  await abrir(page, '/agora/pedidos', 'load');
  await expect(page.getByText('Concluído').first()).toBeVisible();
});
