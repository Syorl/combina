import { celular, email, entrar, test } from './base';
test('overflow', async ({ page }, info) => {
  test.skip(!celular(info));
  await entrar(page, email('marina.alves'));
  for (const url of ['/agora', '/conta']) {
    await page.goto(url, { waitUntil: 'networkidle' }); await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const out: string[] = [];
      const dentroDeRolagem = (e: Element) => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
      for (const e of Array.from(document.body.querySelectorAll('*'))) {
        const b = e.getBoundingClientRect();
        if (b.right > innerWidth + 1 && b.width > 0 && !dentroDeRolagem(e)) out.push(`${e.tagName}.${String(e.className).slice(0, 120)} r=${Math.round(b.right)}`);
      }
      return out.slice(0, 8);
    });
    console.log(url, JSON.stringify(r, null, 1));
  }
});
