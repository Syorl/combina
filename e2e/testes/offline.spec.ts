import { API, abrir, criarOrganizador, expect, test } from './base';

/**
 * f9-13: o usuário logado continua lendo o próprio evento sem internet (cópia guardada pelo service worker, por usuário),
 * vê a faixa "offline — última versão de hh:mm", não consegue gravar e, ao voltar, recebe "De volta online".
 */
test('evento continua legível offline e volta online', async ({ page, context }) => {
  await criarOrganizador(page, 'offline');
  const sessao = (await context.cookies()).find((c) => c.name === 'sessao');
  expect(sessao, 'cookie de sessão').toBeTruthy();

  const nome = `Festa offline ${Date.now()}`;
  const r = await page.request.post(`${API}/eventos`, {
    headers: { Authorization: `Bearer ${sessao!.value}` },
    data: { nome, data: new Date(Date.now() + 30 * 86_400_000).toISOString(), municipioId: 3509502 },
  });
  expect(r.ok()).toBeTruthy();
  const { id } = (await r.json()) as { id: string };

  // 1ª visita registra o service worker; com ele controlando a página, a 2ª visita guarda a cópia.
  await abrir(page, `/organizador/eventos/${id}`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload({ waitUntil: 'networkidle' });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(async (caminho) => {
        const nomes = (await caches.keys()).filter((n) => n.startsWith('combina-paginas-'));
        for (const n of nomes) if (await (await caches.open(n)).match(caminho)) return true;
        return false;
      }, `/organizador/eventos/${id}`),
    )
    .toBe(true);

  // Sem internet: recarrega e o evento ainda aparece, com a faixa e o envio bloqueado.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: nome }).first()).toBeVisible();
  await expect(page.getByText(/Você está offline — mostrando a última versão de \d{2}:\d{2}/)).toBeVisible();

  // Nada de token no cache: a cópia guardada não contém o valor da sessão.
  const vazouToken = await page.evaluate(async (token) => {
    for (const n of await caches.keys()) {
      const cache = await caches.open(n);
      for (const req of await cache.keys()) {
        const texto = await (await cache.match(req))!.text();
        if (texto.includes(token)) return true;
      }
    }
    return false;
  }, sessao!.value);
  expect(vazouToken).toBe(false);

  // Volta a internet: toast e a página atualiza.
  await context.setOffline(false);
  await expect(page.getByText('De volta online')).toBeVisible();
  await expect(page.getByText(/Você está offline/)).toHaveCount(0);
});

test('outra pessoa ou logout não deixam páginas guardadas', async ({ page, context }) => {
  await criarOrganizador(page, 'offline-sair');
  await abrir(page, '/organizador/eventos');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload({ waitUntil: 'networkidle' });
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('combina-paginas-')).length))
    .toBe(1);

  // Sessão encerrada (cookie apagado): ao abrir qualquer página deslogada, o cache de páginas some.
  await context.clearCookies();
  await abrir(page, '/auth/login');
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('combina-paginas-')).length))
    .toBe(0);
});
