import { abrir, celular, email, entrar, expect, SENHA, test } from './base';

const API = process.env.E2E_API_URL ?? 'http://localhost:4300/api/v1';

test.describe('Moderação e verificação no painel admin', () => {
  test('admin oculta uma avaliação denunciada pelo popup de confirmação', async ({ page }, info) => {
    test.skip(celular(info), 'A avaliação denunciada é única no seed; o fluxo de escrita roda uma vez.');

    // 1. Faz login na API como organizadora e admin para garantir uma denúncia aberta sobre avaliação.
    const loginOrg = await page.request.post(`${API}/auth/login`, {
      data: { email: email('marina.alves'), senha: SENHA },
      headers: { 'x-forwarded-for': '10.200.1.1' },
    });
    expect(loginOrg.ok()).toBeTruthy();
    const { accessToken: tokenOrg } = (await loginOrg.json()) as { accessToken: string };

    const loginAdmin = await page.request.post(`${API}/auth/login`, {
      data: { email: email('admin'), senha: SENHA },
      headers: { 'x-forwarded-for': '10.200.1.2' },
    });
    expect(loginAdmin.ok()).toBeTruthy();
    const { accessToken: tokenAdmin } = (await loginAdmin.json()) as { accessToken: string };

    const resContratacoes = await page.request.get(`${API}/contratacoes?porPagina=20`, {
      headers: { Authorization: `Bearer ${tokenOrg}`, 'x-forwarded-for': '10.200.1.1' },
    });
    expect(resContratacoes.ok()).toBeTruthy();
    const listaContratacoes = (await resContratacoes.json()) as {
      dados: Array<{ id: string; avaliacoes: Array<{ id: string; autor: string; comentario: string | null }> }>;
    };

    const avaliacaoAlvo = listaContratacoes.dados
      .flatMap((c) => c.avaliacoes ?? [])
      .find((a) => a.autor === 'FORNECEDOR');
    expect(avaliacaoAlvo).toBeTruthy();

    // Se estiver oculta de execução anterior, restaura antes como admin para garantir estado limpo.
    await page.request.post(`${API}/admin/moderacao/avaliacoes/${avaliacaoAlvo!.id}/restaurar`, {
      headers: { Authorization: `Bearer ${tokenAdmin}`, 'x-forwarded-for': '10.200.1.2' },
    });

    const motivoRelato = `Comentário reportado para revisão E2E ${Date.now()}`;
    const resDenuncia = await page.request.post(`${API}/denuncias`, {
      headers: { Authorization: `Bearer ${tokenOrg}`, 'x-forwarded-for': '10.200.1.1' },
      data: {
        alvo: 'AVALIACAO',
        alvoId: avaliacaoAlvo!.id,
        motivo: 'CONTEUDO_OFENSIVO',
        descricao: motivoRelato,
      },
    });
    expect([200, 201, 409]).toContain(resDenuncia.status());

    // 2. Admin acessa /admin/denuncias, filtra por Avaliação e vê conteúdo, motivo e quem denunciou.
    await entrar(page, email('admin'));
    await abrir(page, '/admin/denuncias');
    await expect(page.getByRole('heading', { name: 'Denúncias' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Contadores de denúncias' })).toBeVisible();

    await page.getByRole('navigation', { name: 'Filtrar por tipo' }).getByRole('link', { name: 'Avaliação' }).click();
    await expect(page).toHaveURL(/alvo=AVALIACAO/);

    const textoAvaliacao = avaliacaoAlvo!.comentario ?? 'Excelente organizadora';
    const cartao = page.locator('li', { hasText: textoAvaliacao }).first();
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
    await entrar(page, email('admin'));

    await abrir(page, '/admin/fila');
    await expect(page.getByRole('heading', { name: 'Fila de moderação' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Contadores da fila' })).toBeVisible();

    await abrir(page, '/admin/fornecedores?status=APROVADO');
    await expect(page.getByRole('heading', { name: 'Fornecedores', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Pedidos de verificação/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Histórico de verificações' })).toBeVisible();
  });
});
