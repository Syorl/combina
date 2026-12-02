import { defineConfig } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Capturas do roteiro do vídeo (f11-08b): fora de `testes/`, não entra no e2e.
 * Rodar com a stack da worktree no ar: `npx playwright test -c capturas/playwright.config.ts --workers=1`.
 * Sempre headless; os vídeos finais vão para docs/apresentacao/capturas/ (ver roteiro-video.spec.ts).
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ambiente = require('../scripts/ambiente.cjs').resolver() as { urlFront: string; urlApi: string };

const estado = join(__dirname, '..', '.estado', 'env.json');
if (!process.env.E2E_SENHA && existsSync(estado)) process.env.E2E_SENHA = JSON.parse(readFileSync(estado, 'utf8')).senha;

const executablePath = process.env.E2E_CHROMIUM || undefined;

export default defineConfig({
  testDir: '.',
  testMatch: 'roteiro-video.spec.ts',
  outputDir: '../test-results/capturas',
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_URL ?? ambiente.urlFront,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    headless: true,
    trace: 'off',
    screenshot: 'off',
    launchOptions: { executablePath },
  },
  projects: [
    {
      name: 'desktop-1280',
      use: { viewport: { width: 1280, height: 720 }, video: { mode: 'on', size: { width: 1280, height: 720 } } },
    },
    {
      name: 'celular-390',
      use: { viewport: { width: 390, height: 844 }, hasTouch: true, video: { mode: 'on', size: { width: 390, height: 844 } } },
    },
  ],
});
