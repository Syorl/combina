import { chromium } from '@playwright/test';
const n = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
for (const [tema, w] of [['claro', 1280], ['escuro', 375]]) {
  const c = await n.newContext({ viewport: { width: w, height: 820 } });
  await c.addCookies([{ name: 'tema', value: tema, url: 'http://localhost:3100' }]);
  const p = await c.newPage();
  await p.goto('http://localhost:3100/privacidade', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  await p.screenshot({ path: `test-results/priv_${tema}_${w}.png` });
  await p.goto('http://localhost:3100/auth/cadastro', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  await p.screenshot({ path: `test-results/cad_${tema}_${w}.png` });
  await c.close();
}
await n.close();
