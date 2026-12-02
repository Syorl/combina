import { execFileSync } from 'node:child_process';
import { abrir, email, entrar, expect, outraPessoa, test } from './base';

// Banco da stack DESTA worktree (o nome do projeto vem de scripts/ambiente.cjs).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PROJETO = (require('../scripts/ambiente.cjs').resolver() as { projeto: string }).projeto;

test.describe('Modo Dia D (Central do Evento)', () => {
  test.beforeAll(() => {
    // Garante que o evento "Casamento Marina & Gustavo" tenha data de HOJE para ativar a janela do Dia D
    execFileSync(
      'docker',
      ['exec', `${PROJETO}-database-1`, 'psql', '-U', 'e2e', '-d', 'e2e', '-c', "UPDATE eventos SET data = NOW() WHERE nome = 'Casamento Marina & Gustavo';"],
      { stdio: 'inherit' },
    );
  });

  test('fornecedor faz check-in no dia do evento e organizador vê atualização ao vivo em 375px', async ({
    page,
    browser,
  }, info) => {
    // Define viewport mobile de 375px para o teste
    await page.setViewportSize({ width: 375, height: 812 });

    // 1. Organizadora Marina entra e navega para seu evento
    await entrar(page, email('marina.alves'));
    await abrir(page, '/organizador/eventos', 'load');

    const linkEvento = page.getByRole('link', { name: /Casamento Marina & Gustavo/i }).first();
    await expect(linkEvento).toBeVisible();
    await linkEvento.click();
    await expect(page).toHaveURL(/\/organizador\/eventos\/[0-9a-f-]{36}/);

    const urlEvento = page.url();
    const eventoId = urlEvento.split('/organizador/eventos/')[1]?.split(/[?#]/)[0];
    expect(eventoId).toBeDefined();

    // 2. No dia do evento, a página do evento mostra o botão/link "Modo Dia D"
    const botaoDiaD = page.getByRole('link', { name: /Modo Dia D/i }).first();
    await expect(botaoDiaD).toBeVisible();
    await botaoDiaD.click();

    // 3. Abre a central de controle /organizador/eventos/[id]/dia-d
    await expect(page).toHaveURL(new RegExp(`/organizador/eventos/${eventoId}/dia-d`));

    // Verifica elementos visuais pensados para celular (375px)
    await expect(page.getByRole('heading', { name: /Casamento Marina & Gustavo/i })).toBeVisible();
    await expect(page.getByText(/Próximo Marco/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Fornecedores do Evento/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Checklist do Dia/i })).toBeVisible();

    // 4. Em outro contexto (outra pessoa), Fornecedor 001 abre sua contratação
    const forn = await outraPessoa(browser, info);
    await entrar(forn.page, email('fornecedor001'));
    await abrir(forn.page, '/fornecedor/contratacoes', 'load');

    const linkContratacaoForn = forn.page.getByRole('link', { name: /Casamento Marina & Gustavo/i }).first();
    await expect(linkContratacaoForn).toBeVisible();
    await linkContratacaoForn.click();
    await expect(forn.page).toHaveURL(/\/fornecedor\/contratacoes\/[0-9a-f-]{36}/);

    // 5. Na tela da contratação, o fornecedor tem os botões de check-in do Modo Dia D
    const secaoCheckin = forn.page.getByRole('region', { name: /Controle Dia D/i });
    await expect(secaoCheckin).toBeVisible();

    const botaoCheguei = secaoCheckin.getByRole('button', { name: /Cheguei ao local/i });
    await expect(botaoCheguei).toBeVisible();
    await botaoCheguei.click();

    // Verifica que o status do fornecedor virou "Chegou"
    await expect(secaoCheckin.getByText('Chegou')).toBeVisible();

    // 6. Na tela da organizadora (em 375px), o cartão do fornecedor atualiza em tempo real
    await expect(page.getByText('Chegou').first()).toBeVisible({ timeout: 15_000 });

    // 7. Organizadora interage com o checklist do dia
    const itemChecklist = page.locator('main section[aria-labelledby="titulo-checklist"] li').first();
    if (await itemChecklist.isVisible()) {
      await itemChecklist.click();
    }

    // 8. Botão "Algo deu errado no evento" está visível e acessível na tela mobile
    const botaoAlgoDeuErrado = page.getByRole('button', { name: /Algo deu errado no evento/i });
    await expect(botaoAlgoDeuErrado).toBeVisible();

    await forn.ctx.close();
  });
});
