import path from 'node:path';
import { celular, email, entrar, test } from './base';
const DIR = path.resolve(__dirname, '../../docs/redesign/f11-03b');
for (const tema of ['claro', 'escuro'] as const) {
  test(`prints ${tema}`, async ({ page, context, baseURL }, info) => {
    test.setTimeout(240_000);
    const w = celular(info) ? 375 : 1280;
    await context.addCookies([{ name: 'tema', value: tema, url: baseURL! }]);
    const foto = async (nome: string, inteira = false) => { await page.waitForTimeout(900); const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (sobra > 0) console.log(`ROLAGEM-HORIZONTAL ${nome} ${w} ${sobra}px`); await page.screenshot({ path: `${DIR}/${nome}-${w}-${tema}.png`, fullPage: inteira }); };
    await entrar(page, email('marina.alves'));
    await foto('inicio');
    await page.goto('/organizador/eventos', { waitUntil: 'networkidle' }); await foto('eventos');
    await page.locator('main a[href^="/organizador/eventos/"]:not([href$="novo"]):not([href*="exemplo"])').first().click(); await page.waitForLoadState('networkidle'); await foto('evento-detalhe', true);
    await page.goto('/organizador/pedidos', { waitUntil: 'networkidle' }); await foto('pedidos', true);
    await page.goto('/organizador/pedidos?aba=historico', { waitUntil: 'networkidle' }); await foto('pedidos-historico');
    await page.goto('/organizador/marketplace', { waitUntil: 'networkidle' }); await foto('busca');
    await page.goto('/organizador/contratacoes', { waitUntil: 'networkidle' }); await foto('contratacoes');
    await page.goto('/agora', { waitUntil: 'networkidle' }); await foto('agora');
    await page.goto('/agora/pedidos', { waitUntil: 'networkidle' }); await foto('agora-pedidos');
    await page.goto('/conversas', { waitUntil: 'networkidle' }); await foto('conversas');
    await page.goto('/notificacoes', { waitUntil: 'networkidle' }); await foto('notificacoes');
    await page.goto('/conta', { waitUntil: 'networkidle' }); await foto('conta');
  });
}
