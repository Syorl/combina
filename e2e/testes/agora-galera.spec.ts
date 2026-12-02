import { abrir, email, entrar, expect, test, outraPessoa } from './base';

test.describe('Combina Agora: link da galera, votação e divisão da conta', () => {
  test('organizador cria o grupo, dois convidados entram e votam em contextos separados, e o organizador divide a conta', async ({
    page,
    browser,
  }, info) => {
    // 1. Organizadora da carga entra e abre a tela de criar grupo da galera
    await entrar(page, email('marina.alves'));
    // Logada, a página mantém conexões abertas (tempo real) e nunca chega a networkidle.
    await abrir(page, '/organizador/agora/grupos/novo', 'load');

    await expect(page.getByRole('heading', { name: 'Criar Link da Galera' })).toBeVisible();

    // Preenche os dados do grupo
    await page.getByLabel('Título ou ocasião do grupo').fill('Resenha do Time E2E');

    // Seleciona as opções de fornecedores se estiverem disponíveis
    const opcoes = page.locator('input[name="opcoes"]');
    const totalOpcoes = await opcoes.count();
    if (totalOpcoes >= 2) {
      // O checkbox fica escondido (sr-only) dentro do cartão: clica no cartão, como a pessoa faz.
      for (const i of [0, 1]) {
        await page.locator('label:has(input[name="opcoes"])').nth(i).click();
        await expect(opcoes.nth(i)).toBeChecked();
      }
    }

    // Ativa happy hour da empresa
    const checkEmpresa = page.getByRole('checkbox', { name: /happy hour da empresa/i });
    if (await checkEmpresa.isVisible()) {
      await checkEmpresa.check();
      await page.getByLabel(/Nome da empresa/i).fill('ACME Tecnologia');
    }

    // Envia o formulário
    await page.getByRole('button', { name: 'Criar link da galera' }).click();

    // Deve redirecionar para o painel do grupo
    await expect(page).toHaveURL(/\/organizador\/agora\/grupos\/[a-zA-Z0-9-]+/);
    await expect(page.getByRole('heading', { name: /Resenha do Time E2E|Link da Galera/i })).toBeVisible();

    // Obtém o código e link do grupo a partir da tela
    const codigoInput = page.locator('input[readonly]');
    await expect(codigoInput).toBeVisible();
    const urlConvite = await codigoInput.inputValue();
    expect(urlConvite).toContain('/agora/convite/');

    const codigo = urlConvite.split('/agora/convite/')[1];
    expect(codigo).toBeTruthy();

    // 2. Primeiro convidado entra em contexto isolado
    const convidado1 = await outraPessoa(browser, info);
    try {
      await abrir(convidado1.page, `/agora/convite/${codigo}`);
      await expect(convidado1.page.getByRole('heading', { name: /Quem é você na galera\?/i })).toBeVisible();

      await convidado1.page.getByLabel(/Seu apelido/i).fill('Lucas Dev');
      await convidado1.page.getByRole('button', { name: 'Entrar e votar' }).click();

      // Confirma que entrou
      await expect(convidado1.page.getByText(/Lucas Dev/)).toBeVisible();

      // Vota na primeira opção disponível
      const botaoVotar1 = convidado1.page.getByRole('button', { name: 'Votar' }).first();
      if (await botaoVotar1.isVisible()) {
        await botaoVotar1.click();
        await expect(convidado1.page.getByText('Meu voto ✓')).toBeVisible();
      }

      // Marca presença "Vou!"
      await convidado1.page.getByRole('button', { name: 'Vou!' }).click();
      await expect(convidado1.page.getByText('Presença atualizada!')).toBeVisible();
    } finally {
      await convidado1.ctx.close();
    }

    // 3. Segundo convidado entra em outro contexto isolado
    const convidado2 = await outraPessoa(browser, info);
    try {
      await abrir(convidado2.page, `/agora/convite/${codigo}`);
      await expect(convidado2.page.getByRole('heading', { name: /Quem é você na galera\?/i })).toBeVisible();

      await convidado2.page.getByLabel(/Seu apelido/i).fill('Beatriz QA');
      await convidado2.page.getByRole('button', { name: 'Entrar e votar' }).click();

      await expect(convidado2.page.getByText(/Beatriz QA/)).toBeVisible();

      // Marca presença e preferência
      await convidado2.page.getByRole('button', { name: 'Vou!' }).click();
      await convidado2.page.getByPlaceholder(/Ex: cerveja IPA/i).fill('Sem lactose');
      await convidado2.page.getByRole('button', { name: 'Salvar' }).click();
      await expect(convidado2.page.getByText('Presença atualizada!')).toBeVisible();
    } finally {
      await convidado2.ctx.close();
    }

    // 4. Organizador recarrega/observa o painel atualizado com presenças e divide a conta
    await abrir(page, page.url(), 'load');

    // Verifica que a calculadora de quantidades exibiu estimativas
    await expect(page.getByRole('heading', { name: 'Calculadora de Quantidades' })).toBeVisible();
    await expect(page.getByText('Pizzas')).toBeVisible();
    await expect(page.getByText('Cerveja/Bebidas')).toBeVisible();

    // Verifica divisão da conta
    await expect(page.getByRole('heading', { name: 'Divisão da Conta' })).toBeVisible();

    // Marca quem acertou e salva a divisão
    const checkAcertou = page.locator('table input[type="checkbox"]').first();
    if (await checkAcertou.count()) {
      // Checkbox escondido (sr-only) dentro do rótulo: clica no rótulo.
      await page.locator('table label:has(input[type="checkbox"])').first().click();
      await expect(checkAcertou).toBeChecked();
      await page.getByRole('button', { name: 'Salvar divisão da conta' }).click();
      await expect(page.getByText('Divisão da conta salva com sucesso!')).toBeVisible();
    }

    // Se for happy hour da empresa, confere resumo para reembolso
    const secaoReembolso = page.locator('#resumo-reembolso');
    if (await secaoReembolso.isVisible()) {
      await expect(page.getByRole('heading', { name: /Resumo para Reembolso/i })).toBeVisible();
      await expect(page.getByText('Valor reembolsável pela empresa:')).toBeVisible();
    }
  });
});
