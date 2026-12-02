import { expect, test, abrir } from './base';

test.describe('Demo em 1 Clique e Modo Apresentação (f9-10)', () => {
  test.describe.configure({ mode: 'serial' });
  test('montar o cenário → entrar como organizador → seguir 3 passos do roteiro', async ({ page }) => {
    // O base.ts recolhe o painel para ele não cobrir as outras telas; aqui ele precisa começar aberto.
    await page.addInitScript(() => localStorage.setItem('combina_demo_recolhido', '0'));

    // 1. Acessa a rota /demo
    await abrir(page, '/demo');

    // Confere cabeçalho da página de demonstração
    await expect(page.getByRole('heading', { name: 'Demo em 1 clique', level: 1 })).toBeVisible();
    await expect(page.getByText('Ambiente de demonstração e apresentação')).toBeVisible();

    // 2. Clica no botão "Montar cenário"
    const botaoMontar = page.getByRole('button', { name: /Montar cenário/i });
    await expect(botaoMontar).toBeVisible();
    await expect(botaoMontar).toBeEnabled();
    await botaoMontar.click();

    // Espera a mensagem de sucesso da montagem do cenário
    await expect(
      page.getByText(/Cenário de demonstração montado com sucesso|Cenário montado e verificado/i).first(),
    ).toBeVisible({ timeout: 30_000 });

    // 3. Clica em "Entrar como organizador" (login em 1 clique com token curto)
    const botaoEntrarOrganizador = page.getByRole('button', { name: 'Entrar como organizador' });
    await expect(botaoEntrarOrganizador).toBeVisible();
    await botaoEntrarOrganizador.click();

    // Aguarda o login e redirecionamento para a área logada do organizador
    await expect(page).toHaveURL(/\/(organizador\/eventos|painel)/, { timeout: 15_000 });

    // 4. O painel flutuante "Roteiro da demo" deve estar presente na tela
    const painelRoteiro = page.getByRole('complementary', { name: 'Roteiro da Apresentação' });
    await expect(painelRoteiro).toBeVisible();
    await expect(painelRoteiro.getByText('Roteiro da Demo')).toBeVisible();

    // Testa o toggle do Modo Apresentação
    const switchModoApresentacao = painelRoteiro.getByRole('switch');
    await expect(switchModoApresentacao).toBeVisible();
    await switchModoApresentacao.click();

    // Verifica que a classe modo-apresentacao foi adicionada ao elemento raiz html
    await expect(page.locator('html')).toHaveClass(/modo-apresentacao/);

    // 5. Segue 3 passos do roteiro
    // Passo 1 do roteiro: Navega para o próximo passo (Passo 2 - Encontrar Fornecedores)
    await painelRoteiro.getByRole('button', { name: 'Próximo', exact: true }).click();
    await expect(painelRoteiro.getByText(/Passo 2 de/i)).toBeVisible();
    await expect(painelRoteiro.getByText('Encontrar Fornecedores')).toBeVisible();

    // Clica no link do passo 2 para ir direto à tela
    await painelRoteiro.getByRole('link', { name: 'Ir para esta tela' }).click();
    await expect(page).toHaveURL(/\/fornecedores/);

    // Passo 2 do roteiro: Navega para o próximo passo (Passo 3 - Comparador & Contrato)
    await painelRoteiro.getByRole('button', { name: 'Próximo', exact: true }).click();
    await expect(painelRoteiro.getByText(/Passo 3 de/i)).toBeVisible();
    await expect(painelRoteiro.getByText('Comparador & Contrato')).toBeVisible();

    // Clica no link do passo 3
    await painelRoteiro.getByRole('link', { name: 'Ir para esta tela' }).click();
    await expect(page).toHaveURL(/\/organizador\/eventos/);

    // Passo 3 do roteiro: Navega para o próximo passo (Passo 4 - Conversas em Tempo Real)
    await painelRoteiro.getByRole('button', { name: 'Próximo', exact: true }).click();
    await expect(painelRoteiro.getByText(/Passo 4 de/i)).toBeVisible();
    await expect(painelRoteiro.getByText('Conversas em Tempo Real')).toBeVisible();

    // Clica no link do passo 4
    await painelRoteiro.getByRole('link', { name: 'Ir para esta tela' }).click();
    await expect(page).toHaveURL(/\/conversas/);

    // 6. Testa recolher e expandir o painel
    await painelRoteiro.getByRole('button', { name: 'Recolher painel de demonstração' }).click();
    const botaoExpandir = page.getByRole('button', { name: /Roteiro Demo/i });
    await expect(botaoExpandir).toBeVisible();

    await botaoExpandir.click();
    await expect(painelRoteiro).toBeVisible();
  });
});
