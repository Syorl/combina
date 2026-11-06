import * as fs from 'node:fs';
import * as path from 'node:path';
import { test, expect } from '../testes/base';
import { email, entrar, SENHA } from '../testes/base';
import { ROTAS_AUDITORIA, type RotaAuditoria } from './rotas';
import { salvarScreenshotOtimizado } from './util-imagem';
import { analisarPagina, type AnaliseElemento } from './avaliador-usabilidade';

test.describe.configure({ mode: 'serial' });

const PASTA_DOCS = fs.existsSync(path.resolve(process.cwd(), 'docs/auditoria'))
  ? path.resolve(process.cwd(), 'docs/auditoria')
  : path.resolve(process.cwd(), '../docs/auditoria');
const ARQUIVO_RESULTADOS = path.join(PASTA_DOCS, 'metricas-coletadas.json');

interface RegistroAuditoria {
  rota: RotaAuditoria;
  largura: number;
  analise?: AnaliseElemento;
  erro?: string;
  prints: string[];
}

function obterSenha(): string {
  if (process.env.E2E_SENHA) return process.env.E2E_SENHA;
  for (const p of [
    path.resolve(process.cwd(), '.estado/env.json'),
    path.resolve(process.cwd(), 'e2e/.estado/env.json'),
    path.resolve(process.cwd(), '../e2e/.estado/env.json'),
  ]) {
    if (fs.existsSync(p)) {
      try {
        const dados = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (dados.senha) return dados.senha;
      } catch {}
    }
  }
  return SENHA;
}

function salvarMetrica(registro: RegistroAuditoria) {
  try {
    let existentes: RegistroAuditoria[] = [];
    if (fs.existsSync(ARQUIVO_RESULTADOS)) {
      existentes = JSON.parse(fs.readFileSync(ARQUIVO_RESULTADOS, 'utf8'));
    }
    existentes.push(registro);
    fs.writeFileSync(ARQUIVO_RESULTADOS, JSON.stringify(existentes, null, 2));
  } catch {
    // Falha silenciosa de escrita de métrica
  }
}

test.describe('Auditoria de Usabilidade do Combina', () => {
  test.setTimeout(300_000); // 5 minutos por perfil

  // 1. Visitante (Deslogado)
  test('auditoria: rotas de visitante', async ({ page }, info) => {
    const largura = info.project.name.startsWith('celular') ? 375 : 1280;
    const rotas = ROTAS_AUDITORIA.filter((r) => r.perfil === 'visitante');

    for (const r of rotas) {
      try {
        await page.goto(r.caminho, { waitUntil: 'load', timeout: 15_000 });
        await page.waitForTimeout(300);

        // Tema claro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'claro';
        });
        await page.waitForTimeout(100);
        const bufClaro = await page.screenshot();
        const nomeClaro = `${r.id}-${largura}-claro.png`;
        await salvarScreenshotOtimizado({ buffer: bufClaro, nomeArquivo: nomeClaro });

        // Tema escuro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'escuro';
        });
        await page.waitForTimeout(100);
        const bufEscuro = await page.screenshot();
        const nomeEscuro = `${r.id}-${largura}-escuro.png`;
        await salvarScreenshotOtimizado({ buffer: bufEscuro, nomeArquivo: nomeEscuro });

        const analise = await analisarPagina(page);
        salvarMetrica({
          rota: r,
          largura,
          analise,
          prints: [nomeClaro, nomeEscuro],
        });
      } catch (err) {
        salvarMetrica({
          rota: r,
          largura,
          erro: String(err),
          prints: [],
        });
      }
    }
    expect(true).toBe(true);
  });

  // 2. Organizador (marina.alves)
  test('auditoria: rotas de organizador', async ({ page }, info) => {
    const largura = info.project.name.startsWith('celular') ? 375 : 1280;
    const rotas = ROTAS_AUDITORIA.filter((r) => r.perfil === 'organizador');

    await entrar(page, email('marina.alves'), obterSenha());
    await page.waitForTimeout(300);

    for (const r of rotas) {
      try {
        await page.goto(r.caminho, { waitUntil: 'load', timeout: 15_000 });
        await page.waitForTimeout(300);

        // Tema claro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'claro';
        });
        await page.waitForTimeout(100);
        const bufClaro = await page.screenshot();
        const nomeClaro = `${r.id}-${largura}-claro.png`;
        await salvarScreenshotOtimizado({ buffer: bufClaro, nomeArquivo: nomeClaro });

        // Tema escuro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'escuro';
        });
        await page.waitForTimeout(100);
        const bufEscuro = await page.screenshot();
        const nomeEscuro = `${r.id}-${largura}-escuro.png`;
        await salvarScreenshotOtimizado({ buffer: bufEscuro, nomeArquivo: nomeEscuro });

        const analise = await analisarPagina(page);
        salvarMetrica({
          rota: r,
          largura,
          analise,
          prints: [nomeClaro, nomeEscuro],
        });
      } catch (err) {
        salvarMetrica({
          rota: r,
          largura,
          erro: String(err),
          prints: [],
        });
      }
    }
    expect(true).toBe(true);
  });

  // 3. Fornecedor (fornecedor001)
  test('auditoria: rotas de fornecedor', async ({ page }, info) => {
    const largura = info.project.name.startsWith('celular') ? 375 : 1280;
    const rotas = ROTAS_AUDITORIA.filter((r) => r.perfil === 'fornecedor');

    await entrar(page, email('fornecedor001'), obterSenha());
    await page.waitForTimeout(300);

    for (const r of rotas) {
      try {
        await page.goto(r.caminho, { waitUntil: 'load', timeout: 15_000 });
        await page.waitForTimeout(300);

        // Tema claro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'claro';
        });
        await page.waitForTimeout(100);
        const bufClaro = await page.screenshot();
        const nomeClaro = `${r.id}-${largura}-claro.png`;
        await salvarScreenshotOtimizado({ buffer: bufClaro, nomeArquivo: nomeClaro });

        // Tema escuro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'escuro';
        });
        await page.waitForTimeout(100);
        const bufEscuro = await page.screenshot();
        const nomeEscuro = `${r.id}-${largura}-escuro.png`;
        await salvarScreenshotOtimizado({ buffer: bufEscuro, nomeArquivo: nomeEscuro });

        const analise = await analisarPagina(page);
        salvarMetrica({
          rota: r,
          largura,
          analise,
          prints: [nomeClaro, nomeEscuro],
        });
      } catch (err) {
        salvarMetrica({
          rota: r,
          largura,
          erro: String(err),
          prints: [],
        });
      }
    }
    expect(true).toBe(true);
  });

  // 4. Admin (admin)
  test('auditoria: rotas de admin', async ({ page }, info) => {
    const largura = info.project.name.startsWith('celular') ? 375 : 1280;
    const rotas = ROTAS_AUDITORIA.filter((r) => r.perfil === 'admin');

    await entrar(page, email('admin'), obterSenha());
    await page.waitForTimeout(300);

    for (const r of rotas) {
      try {
        await page.goto(r.caminho, { waitUntil: 'load', timeout: 15_000 });
        await page.waitForTimeout(300);

        // Tema claro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'claro';
        });
        await page.waitForTimeout(100);
        const bufClaro = await page.screenshot();
        const nomeClaro = `${r.id}-${largura}-claro.png`;
        await salvarScreenshotOtimizado({ buffer: bufClaro, nomeArquivo: nomeClaro });

        // Tema escuro
        await page.evaluate(() => {
          document.documentElement.dataset.tema = 'escuro';
        });
        await page.waitForTimeout(100);
        const bufEscuro = await page.screenshot();
        const nomeEscuro = `${r.id}-${largura}-escuro.png`;
        await salvarScreenshotOtimizado({ buffer: bufEscuro, nomeArquivo: nomeEscuro });

        const analise = await analisarPagina(page);
        salvarMetrica({
          rota: r,
          largura,
          analise,
          prints: [nomeClaro, nomeEscuro],
        });
      } catch (err) {
        salvarMetrica({
          rota: r,
          largura,
          erro: String(err),
          prints: [],
        });
      }
    }
    expect(true).toBe(true);
  });
});
