import { abrir, celular, expect, SENHA, test, email, entrar, outraPessoa } from './base';
import type { Page } from '@playwright/test';

const FORNECEDOR = { conta: 'fornecedor001', loja: 'Atelier Buffet & Gastronomia', cidade: 'São Paulo', bairro: 'Jardins' };

async function escolherCidade(page: Page, nome: string) {
  // Mesmo efeito do rascunho (a página atualiza depois de abrir a etapa e pode zerar o campo): repete até a lista aparecer.
  await expect(async () => {
    await page.getByRole('combobox', { name: 'Cidade' }).fill(nome);
    await page.getByRole('option').first().click({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
}

/** Dia único por teste (o fornecedor só atende um evento por dia): evita choque entre execuções repetidas e entre os dois tamanhos de tela. */
function dataDoEvento(): string {
  const d = new Date(Date.UTC(2028, 0, 1) + (Math.floor(Math.random() * 2800)) * 86_400_000);
  const [ano, mes, dia] = d.toISOString().slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

async function proximaEtapa(page: Page, numero: number) {
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText(`Etapa ${numero} de 5`)).toBeVisible();
  // Cada etapa salva o rascunho (cookie + atualização da página): espera assentar antes de mexer nos campos.
  await page.waitForLoadState('networkidle');
}

async function criarEvento(page: Page, nome: string) {
  await abrir(page, '/organizador/eventos/novo');
  await page.getByLabel('Nome do evento').fill(nome);
  await page.getByRole('combobox', { name: 'Tipo de evento' }).click();
  await page.getByRole('option', { name: 'Aniversário' }).click();
  await proximaEtapa(page, 2);
  const data = page.getByLabel('Data', { exact: true });
  const dia = dataDoEvento();
  // O salvamento do rascunho atualiza a página logo depois de abrir a etapa e pode zerar o campo nesses primeiros
  // milissegundos (ninguém digita tão rápido); repete até o valor assentar.
  await expect(async () => {
    await data.fill(dia);
    await data.press('Tab');
    await expect(data).toHaveValue(dia, { timeout: 1500 });
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('Etapa 3 de 5')).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await escolherCidade(page, FORNECEDOR.cidade);
  await page.getByLabel('Bairro (opcional)').fill(FORNECEDOR.bairro);
  await proximaEtapa(page, 4);
  await proximaEtapa(page, 5);
  await page.getByRole('checkbox', { name: 'Fotografia' }).check();
  await page.getByRole('button', { name: /^Publicar/ }).click();
  await expect(page).toHaveURL(/\/organizador\/eventos\/[0-9a-f-]{36}$/);
}

const guardar: { solicitacao?: string; conta?: string; contratacao?: string; evento: string } = { evento: `Festa E2E ${Date.now()}` };

test.describe.serial('fluxo completo: orçamento, proposta, sinal, chat e avaliação', () => {
  test('organizador cria o evento', async ({ page }, info) => {
    const conta = `e2e-fluxo-${Date.now()}-${info.project.name}@exemplo.combina.dev`;
    guardar.conta = conta;
    await abrir(page, '/auth/cadastro');
    await page.getByLabel('Nome', { exact: true }).fill('Organizador E2E');
    await page.getByLabel('E-mail').fill(conta);
    await page.getByLabel(/^Senha/).fill(SENHA);
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(/\/painel/);
    await criarEvento(page, guardar.evento);
    await expect(page.getByRole('heading', { name: guardar.evento })).toBeVisible();

    // Busca partindo do evento: cidade e bairro dele
    await page.getByRole('link', { name: 'Buscar fornecedores' }).first().click();
    await expect(page.getByText(/Jardins, São Paulo/).first()).toBeVisible();
    await page.getByRole('link', { name: new RegExp(FORNECEDOR.loja.replace('&','\&')) }).first().click();
    await expect(page).toHaveURL(/\/organizador\/marketplace\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: FORNECEDOR.loja, level: 1 })).toBeVisible();

    // Pedir orçamento (no celular o formulário abre numa folha)
    if (celular(info)) await page.getByRole('button', { name: 'Pedir orçamento' }).click();
    await page.getByRole('combobox', { name: 'Evento', exact: true }).click();
    await page.getByRole('option', { name: new RegExp(guardar.evento) }).click();
    // No celular o formulário da folha pode ser redesenhado logo após abrir e zerar o campo: repete até assentar.
    const mensagem = page.getByLabel('Mensagem para o fornecedor');
    await expect(async () => {
      await mensagem.fill('Olá! Quero um orçamento de fotografia para o aniversário.');
      await expect(mensagem).toHaveValue(/orçamento/, { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Enviar solicitação' }).click();
    await expect(page).toHaveURL(/\/organizador\/solicitacoes\/[0-9a-f-]{36}/);
    guardar.solicitacao = page.url();
    await page.screenshot({ path: 'test-results/solicitacao.png', fullPage: true });
  });

  test('fornecedor envia a proposta', async ({ browser }, info) => {
    const { ctx, page } = await outraPessoa(browser, info);
    await entrar(page, email(FORNECEDOR.conta));
    await abrir(page, '/fornecedor/solicitacoes');
    await page.getByRole('link', { name: guardar.evento }).click();
    await expect(page).toHaveURL(new RegExp("/fornecedor/solicitacoes/[0-9a-f-]{36}"));
    await page.getByLabel('Valor total em R$').fill('2000,00');
    await page.getByLabel('Descrição da proposta').fill('Cobertura fotográfica completa, 4 horas, com álbum digital.');
    await page.getByRole('textbox', { name: 'Válida até' }).fill('30/06/2027');
    await page.getByRole('button', { name: 'Enviar proposta' }).click();
    await expect(page.getByText('Cobertura fotográfica completa').first()).toBeVisible();
    await ctx.close();
  });

  test('organizador aceita a proposta e paga o sinal', async ({ page }) => {
    await entrar(page, guardar.conta!);
    await abrir(page, new URL(guardar.solicitacao!).pathname, 'load');
    await page.getByRole('button', { name: /Aceitar/ }).first().click();
    await page.getByRole('button', { name: 'Confirmar: aceitar proposta' }).click();
    await expect(page).toHaveURL(new RegExp('/organizador/contratacoes/[0-9a-f-]{36}'));
    guardar.contratacao = page.url();
    await page.getByRole('button', { name: 'Pagar sinal' }).click();
    await expect(page.getByText('Sinal pago').first()).toBeVisible();
  });

  test('chat em tempo real entre as duas contas e caixa de Conversas', async ({ browser }, info) => {
    const org = await outraPessoa(browser, info);
    const forn = await outraPessoa(browser, info);
    await entrar(org.page, guardar.conta!);
    await entrar(forn.page, email(FORNECEDOR.conta));

    await abrir(org.page, new URL(guardar.contratacao!).pathname, 'load');
    await expect(org.page.getByText(/Ao vivo:/)).toBeVisible();
    await abrir(forn.page, '/conversas', 'load');
    await forn.page.getByRole('link', { name: new RegExp(guardar.evento) }).first().click();
    await expect(forn.page.getByText(/Ao vivo:/)).toBeVisible();

    await org.page.getByLabel('Nova mensagem').fill('Oi! Posso confirmar o horário das 14h?');
    await org.page.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(forn.page.getByRole('region', { name: 'Conversa', exact: true }).getByText('Oi! Posso confirmar o horário das 14h?')).toBeVisible();

    await forn.page.getByRole('region', { name: 'Conversa', exact: true }).getByLabel('Nova mensagem').fill('Pode sim, 14h está ótimo.');
    await forn.page.getByRole('region', { name: 'Conversa', exact: true }).getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(org.page.getByText('Pode sim, 14h está ótimo.')).toBeVisible();

    // A caixa de Conversas do organizador mostra a conversa com a prévia da última mensagem.
    await abrir(org.page, '/conversas', 'load');
    await expect(org.page.getByRole('link', { name: new RegExp(guardar.evento) }).first()).toContainText('Pode sim, 14h está ótimo.');
    // Arquivar pelo menu tira da lista; em Arquivadas dá para desarquivar.
    const lista = org.page.getByRole('region', { name: 'Lista de conversas' });
    await lista.getByRole('button', { name: /Opções da conversa/ }).first().click();
    await org.page.getByRole('menuitem', { name: 'Arquivar' }).click();
    await expect(lista.getByRole('listitem')).toHaveCount(0);
    await lista.getByRole('button', { name: 'Arquivadas' }).click();
    await expect(lista.getByRole('listitem')).toHaveCount(1);
    await lista.getByRole('button', { name: /Opções da conversa/ }).first().click();
    await org.page.getByRole('menuitem', { name: 'Desarquivar' }).click();
    await expect(lista.getByRole('listitem')).toHaveCount(0);
    await org.ctx.close();
    await forn.ctx.close();
  });
});
