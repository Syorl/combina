import { abrir, email, entrar, expect, test } from './base';

const FORNECEDOR = { conta: 'fornecedor001' };

test.describe('Respostas rápidas e modelos de proposta do fornecedor', () => {
  test('fornecedor usa resposta rápida no chat (via botão ⚡ e via /)', async ({ page }) => {
    // 1. Fornecedor entra e acessa suas conversas
    await entrar(page, email(FORNECEDOR.conta));
    await abrir(page, '/conversas', 'load');

    // 2. Abre a primeira conversa da lista
    const lista = page.getByRole('region', { name: 'Lista de conversas' });
    const primeiroLink = lista.getByRole('link').first();
    await expect(primeiroLink).toBeVisible();
    await primeiroLink.click();
    await expect(page).toHaveURL(/\/conversas\/[0-9a-f-]{36}/);

    const conversa = page.getByRole('region', { name: 'Conversa', exact: true });
    const campoMensagem = conversa.getByLabel('Nova mensagem');
    await expect(campoMensagem).toBeVisible();

    // 3. Testa o botão ⚡ de respostas rápidas
    const botaoRaio = conversa.getByRole('button', { name: 'Respostas rápidas' });
    await expect(botaoRaio).toBeVisible();
    await botaoRaio.click();

    // Verifica que a folha abriu
    const folha = page.getByRole('dialog', { name: 'Respostas rápidas' });
    await expect(folha).toBeVisible();

    // Seleciona uma resposta rápida do seed
    const itemResposta = folha.getByRole('button', { name: /Disponibilidade|Obrigado pelo contato/i }).first();
    await expect(itemResposta).toBeVisible();
    await itemResposta.click();

    // Folha fecha e campo foi preenchido
    await expect(folha).toBeHidden();
    const valorPreenchido = await campoMensagem.inputValue();
    expect(valorPreenchido.length).toBeGreaterThan(5);

    // Envia a mensagem
    await conversa.getByRole('button', { name: 'Enviar mensagem' }).click();
    const log = conversa.getByRole('log');
    await expect(log.getByText(valorPreenchido).first()).toBeVisible();

    // 4. Testa o atalho "/" digitado no início do campo
    await campoMensagem.fill('/');
    await expect(folha).toBeVisible();

    // Escolhe outra resposta rápida
    const outraResposta = folha.getByRole('button', { name: /Formas de pagamento|Pedir mais detalhes/i }).first();
    if (await outraResposta.isVisible()) {
      await outraResposta.click();
      await expect(folha).toBeHidden();
      const novoValor = await campoMensagem.inputValue();
      expect(novoValor.length).toBeGreaterThan(5);
      expect(novoValor).not.toBe('/');
    }
  });

  test('fornecedor salva e usa um modelo de proposta', async ({ page }) => {
    // 1. Fornecedor entra e acessa suas solicitações
    await entrar(page, email(FORNECEDOR.conta));
    await abrir(page, '/fornecedor/solicitacoes', 'load');

    // 2. Abre a primeira solicitação disponível
    const linkSolicitacao = page.getByRole('link', { name: /Formatura|Aguardando proposta|Casamento/i }).first();
    await expect(linkSolicitacao).toBeVisible();
    await linkSolicitacao.click();
    await expect(page).toHaveURL(/\/fornecedor\/solicitacoes\/[0-9a-f-]{36}/);

    // 3. Verifica se o formulário de proposta está presente
    const campoValor = page.getByLabel('Valor total em R$');
    const campoDescricao = page.getByLabel('Descrição da proposta');
    await expect(campoValor).toBeVisible();
    await expect(campoDescricao).toBeVisible();

    // 4. Salvar como modelo: preenche dados atuais
    const valorTeste = '3.500,00';
    const descTeste = 'Pacote Buffet Premium com bebidas e sobremesas finas inclusas.';
    await campoValor.fill(valorTeste);
    await campoDescricao.fill(descTeste);

    const botaoSalvarModelo = page.getByRole('button', { name: 'Salvar como modelo' });
    await expect(botaoSalvarModelo).toBeVisible();
    await botaoSalvarModelo.click();

    const folhaSalvar = page.getByRole('dialog', { name: 'Salvar como modelo' });
    await expect(folhaSalvar).toBeVisible();

    const nomeModelo = `Modelo Especial E2E ${Date.now()}`;
    await folhaSalvar.getByLabel('Nome do modelo').fill(nomeModelo);
    await folhaSalvar.getByRole('button', { name: 'Salvar modelo' }).click();
    await expect(folhaSalvar).toBeHidden();

    // 5. Limpa os campos para testar a aplicação do modelo
    await campoValor.fill('100,00');
    await campoDescricao.fill('Texto temporário para sobrescrever');

    // 6. Usar modelo: abre a folha e aplica o modelo recém-criado
    const botaoUsarModelo = page.getByRole('button', { name: 'Usar modelo' });
    await expect(botaoUsarModelo).toBeVisible();
    await botaoUsarModelo.click();

    const folhaUsar = page.getByRole('dialog', { name: 'Modelos de proposta' });
    await expect(folhaUsar).toBeVisible();
    await expect(folhaUsar.getByText(nomeModelo)).toBeVisible();

    // Clica em usar este modelo
    const cardModelo = folhaUsar.locator('div', { hasText: nomeModelo });
    await cardModelo.getByRole('button', { name: 'Usar este modelo' }).first().click();

    // Folha fecha e os campos são preenchidos
    await expect(folhaUsar).toBeHidden();
    await expect(campoValor).toHaveValue('3.500,00');
    await expect(campoDescricao).toHaveValue(descTeste);
  });
});
