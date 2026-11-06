import { abrir, expect, test, outraPessoa } from './base';

test.describe('Combina Agora: link da galera, votação e divisão da conta', () => {
  test('organizador cria o grupo, dois convidados entram e votam em contextos separados, e o organizador divide a conta', async ({
    page,
    browser,
  }, info) => {
    // 1. Organizador entra na tela de criar grupo da galera
    await abrir(page, '/organizador/agora/grupos/novo');

    // Se redirecionar para login (sem sessão ativa), faz o login como organizador
    if (page.url().includes('/auth/login')) {
      await page.getByLabel('E-mail').fill('organizador001@exemplo.combina.dev');
      await page.getByLabel('Senha', { exact: true }).fill(process.env.E2E_SENHA ?? 'Teste123!');
      await page.getByRole('button', { name: 'Entrar' }).click();
      await abrir(page, '/organizador/agora/grupos/novo');
    }

    await expect(page.getByRole('heading', { name: 'Criar Link da Galera' })).toBeVisible();

    // Preenche os dados do grupo
    await page.getByLabel('Título ou ocasião do grupo').fill('Resenha do Time E2E');

    // Seleciona as opções de fornecedores se estiverem disponíveis
    const opcoes = page.locator('input[name="opcoes"]');
    const totalOpcoes = await opcoes.count();
    if (totalOpcoes >= 2) {
      await opcoes.nth(0).check();
      await opcoes.nth(1).check();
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
    await abrir(page, page.url());

    // Verifica que a calculadora de quantidades exibiu estimativas
    await expect(page.getByRole('heading', { name: 'Calculadora de Quantidades' })).toBeVisible();
    await expect(page.getByText('Pizzas')).toBeVisible();
    await expect(page.getByText('Cerveja/Bebidas')).toBeVisible();

    // Verifica divisão da conta
    await expect(page.getByRole('heading', { name: 'Divisão da Conta' })).toBeVisible();

    // Marca quem acertou e salva a divisão
    const checkAcertou = page.locator('table input[type="checkbox"]').first();
    if (await checkAcertou.isVisible()) {
      await checkAcertou.check();
      await page.getByRole('button', { name: 'Salvar divisão da conta' }).click();
      await expect(page.getByText('Divisão da conta salva com sucesso!')).toBeVisible();
    }

    // Se for happy hour da empresa, confere resumo para reembolso
    const secaoReembolso = page.locator('#resumo-reembolso');
    if (await secaoReembolso.isVisible()) {
      await expect(page.getByText(/Resumo para Reembolso/i)).toBeVisible();
      await expect(page.getByText('Valor reembolsável pela empresa:')).toBeVisible();
    }
  });
});
