import { defineConfig } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Projeto, portas e URLs desta worktree (mesma regra dos scripts de stack).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ambiente = require('./scripts/ambiente.cjs').resolver() as { urlFront: string; urlApi: string };

// A senha das contas de exemplo vem de E2E_SENHA ou do arquivo gerado por `npm run stack:subir` (fora do git).
const estado = join(__dirname, '.estado', 'env.json');
if (!process.env.E2E_SENHA && existsSync(estado)) process.env.E2E_SENHA = JSON.parse(readFileSync(estado, 'utf8')).senha;

// Só para testar localmente com um Chromium já instalado; no CI o Playwright baixa o dele.
const executablePath = process.env.E2E_CHROMIUM || undefined;

export default defineConfig({
  testDir: './testes',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_URL ?? ambiente.urlFront,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'celular-375', use: { viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
});
