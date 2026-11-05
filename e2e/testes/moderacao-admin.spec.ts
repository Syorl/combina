import { CONTAS, SEM_WCAG, API, celular, chamarApi, entrar, expect, semViolacoesWcag, test } from './base';

test.describe('Moderação e verificação no painel admin', () => {
  test('admin oculta uma avaliação denunciada pelo popup de confirmação', async ({ page }, info) => {
    test.skip(celular(info), 'A avaliação denunciada é única no seed; o fluxo de escrita roda uma vez.');

    // 1. Garante que a avaliação do seed esteja visível e registra uma denúncia aberta como organizadora.
    await entrar(page, CONTAS.admin);
    const loginOrg = await page.request.post(`${API}/auth/login`, {
      data: { email: CONTAS.organizador.email, senha: CONTAS.organizador.senha },
    });
    expect(loginOrg.ok()).toBeTruthy();
    const { accessToken: tokenOrg } = (await loginOrg.json()) as { accessToken: string };

    // A contratação passada do seed (a que tem a avaliação do fornecedor) é descoberta pela lista da organizadora.
    const resLista = await page.request.get(`${API}/contratacoes`, { headers: { Authorization: `Bearer ${tokenOrg}` } });
    expect(resLista.ok()).toBeTruthy();
    const corpoLista = (await resLista.json()) as { id: string }[] | { dados: { id: string }[] };
    const lista = Array.isArray(corpoLista) ? corpoLista : corpoLista.dados;
    let avaliacaoAlvo: { id: string; autor: string } | undefined;
    for (const { id } of lista) {
      const r = await page.request.get(`${API}/contratacoes/${id}`, { headers: { Authorization: `Bearer ${tokenOrg}` } });
      const c = (await r.json()) as { avaliacoes?: Array<{ id: string; autor: string; comentario: string | null }> };
      avaliacaoAlvo = c.avaliacoes?.find((a) => a.autor === 'FORNECEDOR' && a.comentario?.startsWith('Organizadora fantástica'));
      if (avaliacaoAlvo) break;
    }
    expect(avaliacaoAlvo).toBeTruthy();

    // Se estiver oculta de execução anterior, restaura antes como admin para garantir estado limpo.
    await chamarApi(page, `/admin/moderacao/avaliacoes/${avaliacaoAlvo!.id}/restaurar`, { metodo: 'POST' });

    const motivoRelato = `Comentário reportado para revisão E2E ${Date.now()}`;
    const resDenuncia = await page.request.post(`${API}/denuncias`, {
      headers: { Authorization: `Bearer ${tokenOrg}` },
      data: {
        alvo: 'AVALIACAO',
        alvoId: avaliacaoAlvo!.id,
        motivo: 'CONTEUDO_OFENSIVO',
        descricao: motivoRelato,
      },
    });
    expect([200, 201, 409]).toContain(resDenuncia.status());

    // 2. Admin acessa /admin/denuncias, filtra por Avaliação e vê conteúdo, motivo e quem denunciou.
    await page.goto('/admin/denuncias');
    await expect(page.getByRole('heading', { name: 'Denúncias' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Contadores de denúncias' })).toBeVisible();

    await page.getByRole('navigation', { name: 'Filtrar por tipo' }).getByRole('link', { name: 'Avaliação' }).click();
    await expect(page).toHaveURL(/alvo=AVALIACAO/);

    const cartao = page.locator('li', { hasText: 'Organizadora fantástica! Alinhamento perfeito, pontualidade e excelente comunicação.' }).first();
    await expect(cartao).toBeVisible();
    await expect(cartao).toContainText('Conteúdo ofensivo');
    await expect(cartao).toContainText('Marina Alves');
    await expect(cartao.getByRole('button', { name: 'Ocultar' })).toBeVisible();
    await expect(cartao.getByRole('button', { name: 'Manter' })).toBeVisible();
    await expect(cartao.getByRole('button', { name: 'Advertir' })).toBeVisible();

    // 3. Clica em Ocultar, preenche o motivo no popup e confirma.
    await cartao.getByRole('button', { name: 'Ocultar' }).click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByRole('heading', { name: 'Ocultar conteúdo denunciado' })).toBeVisible();

    const decisaoTexto = 'Avaliação ocultada pela moderação durante o teste E2E.';
    await dialogo.getByLabel(/Motivo da decisão/i).fill(decisaoTexto);
    await dialogo.getByRole('button', { name: 'Confirmar: ocultar' }).click();

    // 4. O popup fecha e a lista atualiza sem recarregar a página.
    await expect(dialogo).toBeHidden();
    await expect(cartao).toBeHidden();

    // 5. Ao consultar as denúncias procedentes, a avaliação aparece como oculta e com a decisão registrada.
    await page.getByRole('navigation', { name: 'Filtrar por status' }).getByRole('link', { name: /Procedente/i }).click();
    await expect(page).toHaveURL(/status=PROCEDENTE/);
    await expect(page.getByText(decisaoTexto).first()).toBeVisible();
    await expect(page.getByText('Conteúdo oculto').first()).toBeVisible();
  });

  test('fila de moderação e verificação de fornecedores respondem em 375px e 1280px', async ({ page }) => {
    await entrar(page, CONTAS.admin);

    await page.goto('/admin/fila');
    await expect(page.getByRole('heading', { name: 'Fila de moderação' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Contadores da fila' })).toBeVisible();

    await page.goto('/admin/fornecedores?status=APROVADO');
    await expect(page.getByRole('heading', { name: 'Fornecedores', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Pedidos de verificação/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Histórico de verificações' })).toBeVisible();

    if (!SEM_WCAG) await semViolacoesWcag(page);
  });
});
