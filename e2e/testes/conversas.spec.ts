import { abrir, celular, email, entrar, expect, outraPessoa, test } from './base';

test.describe('caixa de Conversas', () => {
  test('lista, busca, filtros e abertura de uma conversa', async ({ page }, info) => {
    await entrar(page, email('marina.alves'));
    await abrir(page, '/conversas', 'load');
    const lista = page.getByRole('region', { name: 'Lista de conversas' });
    await expect(lista.getByRole('link').first()).toBeVisible();
    const total = await lista.getByRole('link').count();
    expect(total).toBeGreaterThanOrEqual(1);

    // Busca pelo nome do primeiro contato
    const nome = (await lista.getByRole('link').first().locator('span.truncate').first().innerText()).trim();
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill(nome);
    await expect(lista.getByRole('link').first()).toContainText(nome);
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill('zzzz-sem-resultado');
    await expect(lista.getByText(/Nada encontrado/)).toBeVisible();
    await lista.getByRole('searchbox', { name: 'Buscar nas conversas' }).fill('');

    // Filtros
    await lista.getByRole('button', { name: 'Arquivadas' }).click();
    await expect(lista.getByRole('button', { name: 'Arquivadas' })).toHaveAttribute('aria-pressed', 'true');
    await lista.getByRole('button', { name: 'Todas', exact: true }).click();

    // Abrir uma conversa: no celular ela ocupa a tela com voltar; no computador abre na coluna da direita
    await lista.getByRole('link').first().click();
    await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}/);
    const conversa = page.getByRole('region', { name: 'Conversa', exact: true });
    await expect(conversa.getByLabel('Nova mensagem')).toBeVisible();
    if (celular(info)) {
      await expect(lista).toBeHidden();
      await page.getByRole('link', { name: 'Voltar para as conversas' }).click();
      await expect(page).toHaveURL(/\/conversas$/);
      await expect(lista).toBeVisible();
    } else {
      await expect(lista).toBeVisible();
    }
  });

  test('enviar uma foto e um PDF numa conversa e ver do outro lado', async ({ page, browser }, info) => {
    // 1. Organizadora Marina entra e abre a conversa com o Atelier Buffet
    await entrar(page, email('marina.alves'));
    await abrir(page, '/conversas', 'load');
    const listaOrg = page.getByRole('region', { name: 'Lista de conversas' });
    const linkAtelier = listaOrg.getByRole('link', { name: /Atelier Buffet/i });
    await expect(linkAtelier).toBeVisible();
    await linkAtelier.click();
    await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}/);
    const conversaOrg = page.getByRole('region', { name: 'Conversa', exact: true });
    await expect(conversaOrg.getByLabel('Nova mensagem')).toBeVisible();

    // 2. Extrai o ID da conversa da URL
    const urlConversa = page.url();
    const solicitacaoId = urlConversa.split('/conversas/')[1]?.split(/[?#]/)[0];
    expect(solicitacaoId).toBeDefined();

    // 3. Fornecedor 001 entra em outro contexto e abre a mesma conversa
    const forn = await outraPessoa(browser, info);
    await entrar(forn.page, email('fornecedor001'));
    await abrir(forn.page, `/conversas/${solicitacaoId}`, 'load');
    const conversaForn = forn.page.getByRole('region', { name: 'Conversa', exact: true });
    await expect(conversaForn.getByLabel('Nova mensagem')).toBeVisible();

    // 4. Marina anexa uma foto PNG e um PDF
    const fotoBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Orcamento) >>\nendobj\n');

    const inputArquivo = conversaOrg.locator('input[type="file"]');
    await inputArquivo.setInputFiles([
      { name: 'referencia.png', mimeType: 'image/png', buffer: fotoBuffer },
      { name: 'projeto.pdf', mimeType: 'application/pdf', buffer: pdfBuffer },
    ]);

    // 5. Verifica a prévia antes de enviar
    const previa = conversaOrg.getByRole('region', { name: 'Arquivos anexados para envio' });
    await expect(previa).toBeVisible();
    await expect(previa.getByText('referencia.png')).toBeVisible();
    await expect(previa.getByText('projeto.pdf')).toBeVisible();

    // 6. Preenche legenda e envia
    const textoMsg = `Anexos do projeto ${Date.now()}`;
    await conversaOrg.getByLabel('Nova mensagem').fill(textoMsg);
    await conversaOrg.getByRole('button', { name: 'Enviar mensagem' }).click();

    // 7. Marina vê a mensagem enviada com foto e PDF
    const logOrg = conversaOrg.getByRole('log');
    await expect(logOrg.getByText(textoMsg)).toBeVisible();
    await expect(logOrg.getByAltText('referencia.png').first()).toBeVisible();
    await expect(logOrg.getByText('projeto.pdf').first()).toBeVisible();

    // 8. No lado do Fornecedor: a foto e o PDF chegam e são visíveis
    const logForn = conversaForn.getByRole('log');
    await expect(logForn.getByText(textoMsg)).toBeVisible();
    const fotoNoForn = logForn.getByAltText('referencia.png').first();
    await expect(fotoNoForn).toBeVisible();
    const pdfNoForn = logForn.getByText('projeto.pdf').first();
    await expect(pdfNoForn).toBeVisible();

    // 9. Clica na miniatura da foto e abre o visualizador modal
    await fotoNoForn.click();
    const modalFoto = forn.page.getByRole('dialog', { name: 'Foto ampliada da conversa' });
    await expect(modalFoto).toBeVisible();
    await modalFoto.getByRole('button', { name: 'Fechar visualização da foto' }).click();
    await expect(modalFoto).toBeHidden();

    // 10. O link do PDF tem o botão/link para baixar
    const linkPdf = logForn.getByRole('link', { name: /Baixar arquivo PDF projeto\.pdf/i }).first();
    await expect(linkPdf).toBeVisible();
    await expect(linkPdf).toHaveAttribute('href', new RegExp(`/bff/conversas/${solicitacaoId}/anexos/`));

    await forn.ctx.close();
  });
});
