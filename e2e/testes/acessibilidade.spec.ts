import AxeBuilder from '@axe-core/playwright';
import { API, CONTAS, SENHA, abrir, email, entrar, expect, test } from './base';
import type { Page } from '@playwright/test';

const TAGS_WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const IMPACTOS_BLOQUEANTES = new Set(['serious', 'critical']);

interface ViolacaoResumida {
  id: string;
  impact: string | null | undefined;
  help: string;
  nos: Array<{ alvo: string; resumo: string }>;
}

async function auditarAxe(page: Page, rotulo: string): Promise<void> {
  // Espera transições iniciais assentarem para medir contraste real (sem opacity: 0 de entrada).
  await page.waitForTimeout(350);
  const resultado = await new AxeBuilder({ page }).withTags(TAGS_WCAG).analyze();
  const graves: ViolacaoResumida[] = resultado.violations
    .filter((v) => IMPACTOS_BLOQUEANTES.has(v.impact ?? ''))
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nos: v.nodes.slice(0, 5).map((n) => ({
        alvo: n.target.join(' '),
        resumo: n.failureSummary ?? '',
      })),
    }));

  expect(
    graves,
    `Violações WCAG sérias/críticas em ${rotulo}:\n${JSON.stringify(graves, null, 2)}`,
  ).toEqual([]);
}

async function definirTema(page: Page, tema: 'claro' | 'escuro'): Promise<void> {
  const urlAtual = new URL(page.url() || 'http://localhost:3392/');
  await page.context().addCookies([
    {
      name: 'tema',
      value: tema,
      domain: urlAtual.hostname,
      path: '/',
    },
  ]);
}

async function obterDadosTeste(page: Page): Promise<{
  fornAgoraId: string;
  lojaId: string;
  eventoId: string;
  codigoConvite: string;
}> {
  const login = await page.request.post(`${API}/auth/login`, {
    data: { email: CONTAS.organizador.email, senha: SENHA },
  });
  const { accessToken } = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };

  const abertosRes = await page.request.get(`${API}/agora/abertos`, { headers });
  const abertosRaw = (await abertosRes.json()) as Array<{ id?: string; perfilFornecedorId?: string }> | { dados?: Array<{ id?: string; perfilFornecedorId?: string }> };
  const abertos = Array.isArray(abertosRaw) ? abertosRaw : (abertosRaw.dados ?? []);
  const fornAgoraId = abertos[0]?.id ?? abertos[0]?.perfilFornecedorId ?? '';

  const lojasRes = await page.request.get(`${API}/publico/fornecedores`);
  const lojasRaw = (await lojasRes.json()) as { dados?: Array<{ id: string }> } | Array<{ id: string }>;
  const lojas = Array.isArray(lojasRaw) ? lojasRaw : (lojasRaw.dados ?? []);
  const lojaId = lojas[0]?.id ?? '';

  const evsRes = await page.request.get(`${API}/eventos`, { headers });
  const evsRaw = (await evsRes.json()) as { dados?: Array<{ id: string; conviteCodigo?: string }> } | Array<{ id: string; conviteCodigo?: string }>;
  const evs = Array.isArray(evsRaw) ? evsRaw : (evsRaw.dados ?? []);
  const eventoId = evs[0]?.id ?? '';
  let codigoConvite = evs[0]?.conviteCodigo ?? '';

  if (eventoId && !codigoConvite) {
    const convsRes = await page.request.get(`${API}/eventos/${eventoId}/convidados`, { headers });
    const convs = (await convsRes.json()) as { evento?: { conviteCodigo?: string } };
    codigoConvite = convs.evento?.conviteCodigo ?? '';
  }

  return {
    fornAgoraId,
    lojaId,
    eventoId,
    codigoConvite,
  };
}

test.describe('Acessibilidade WCAG 2.2 AA (axe-core)', () => {
  test.beforeEach(() => {
    test.setTimeout(120_000);
  });
  test('páginas públicas sem violações sérias ou críticas nos temas claro e escuro', async ({ page }) => {
    const dados = await obterDadosTeste(page);
    const rotas = [
      '/',
      '/auth/login',
      '/auth/cadastro',
      '/termos',
      '/privacidade',
      ...(dados.lojaId ? [`/fornecedores/loja/${dados.lojaId}`] : []),
      ...(dados.codigoConvite ? [`/convite/${dados.codigoConvite}`] : []),
      '/agora/convite/resenha-teste',
    ];

    for (const tema of ['claro', 'escuro'] as const) {
      await abrir(page, '/');
      await definirTema(page, tema);
      for (const rota of rotas) {
        await abrir(page, rota);
        await auditarAxe(page, `${rota} [${tema}]`);
      }
    }
  });

  test('rotas do cliente (organizador) e Combina Agora sem violações sérias ou críticas nos temas claro e escuro', async ({ page }) => {
    const dados = await obterDadosTeste(page);
    await entrar(page, CONTAS.organizador.email);

    const rotas = [
      '/painel',
      '/agora',
      ...(dados.fornAgoraId ? [`/agora/fornecedores/${dados.fornAgoraId}`] : []),
      '/agora/pedidos',
      '/organizador/eventos',
      ...(dados.eventoId ? [`/organizador/eventos/${dados.eventoId}/moodboard`] : []),
      '/organizador/marketplace',
      '/organizador/contratacoes',
      '/conversas',
      '/conta/reputacao',
      '/conta/notificacoes',
    ];

    for (const tema of ['claro', 'escuro'] as const) {
      await definirTema(page, tema);
      for (const rota of rotas) {
        await abrir(page, rota);
        await auditarAxe(page, `${rota} [${tema}]`);
      }
    }
  });

  test('rotas do fornecedor sem violações sérias ou críticas nos temas claro e escuro', async ({ page }) => {
    await entrar(page, email('fornecedor001'));

    const rotas = [
      '/painel',
      '/fornecedor/agora',
      '/fornecedor/combos',
      '/fornecedor/solicitacoes',
      '/fornecedor/servicos',
      '/fornecedor/portfolio',
      '/fornecedor/agenda',
      '/conta/reputacao',
    ];

    for (const tema of ['claro', 'escuro'] as const) {
      await definirTema(page, tema);
      for (const rota of rotas) {
        await abrir(page, rota);
        await auditarAxe(page, `${rota} [${tema}]`);
      }
    }
  });

  test('rotas do admin sem violações sérias ou críticas nos temas claro e escuro', async ({ page }) => {
    const login = await page.request.post(`${API}/auth/login`, {
      data: { email: CONTAS.admin, senha: SENHA },
    });
    const { accessToken } = (await login.json()) as { accessToken: string };
    await abrir(page, '/');
    const host = new URL(page.url()).hostname;
    await page.context().addCookies([{ name: 'sessao', value: accessToken, domain: host, path: '/' }]);

    const rotas = [
      '/admin/atencao',
      '/admin/fornecedores',
      '/admin/agora',
      '/admin/agora?aba=metricas',
      '/admin/agora?aba=qualidade',
      '/admin/denuncias',
    ];

    for (const tema of ['claro', 'escuro'] as const) {
      await definirTema(page, tema);
      for (const rota of rotas) {
        await abrir(page, rota);
        await auditarAxe(page, `${rota} [${tema}]`);
      }
    }
  });

  test('foco visível e navegação por teclado na home e no login', async ({ page }) => {
    await abrir(page, '/');
    await page.keyboard.press('Tab');
    const focoHome = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const estilo = getComputedStyle(el);
      return {
        tag: el.tagName,
        outlineWidth: estilo.outlineWidth,
        outlineStyle: estilo.outlineStyle,
      };
    });
    expect(focoHome).not.toBeNull();
    expect(focoHome!.outlineStyle).not.toBe('none');

    await abrir(page, '/auth/login');
    const campoEmail = page.getByLabel('E-mail');
    await campoEmail.focus();
    await expect(campoEmail).toBeFocused();
    await page.keyboard.press('Tab');
    const campoSenha = page.getByLabel('Senha', { exact: true });
    await expect(campoSenha).toBeFocused();
  });
});
