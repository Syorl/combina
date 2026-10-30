/* Service worker do Combina. Pequeno e conservador, de propósito:
 *  - guarda só arquivos estáticos versionados (/_next/static, /icones) e a página offline;
 *  - NUNCA guarda HTML de páginas, Server Actions, /bff, /api, /auth, /socket.io nem /arquivos:
 *    tudo isso pode ser autenticado ou mudar a cada pedido. Para essas requisições o SW nem interfere.
 * Ao mudar este arquivo, troque VERSAO: o navegador instala o novo SW e o app avisa "nova versão disponível". */
const VERSAO = 'v1';
const CACHE = `combina-estaticos-${VERSAO}`;
const PAGINA_OFFLINE = '/offline.html';
const PRE_CACHE = [PAGINA_OFFLINE, '/icones/icone-192.png', '/icones/icone-512.png'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRE_CACHE.map((url) => new Request(url, { cache: 'reload' })))),
  );
  // Sem skipWaiting automático: o usuário decide quando atualizar (mensagem SKIP_WAITING abaixo).
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('combina-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (evento) => {
  if (evento.data && evento.data.tipo === 'SKIP_WAITING') self.skipWaiting();
});

const ehEstatico = (caminho) => caminho.startsWith('/_next/static/') || caminho.startsWith('/icones/');

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return; // Server Actions e formulários são POST: ficam fora.
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: sempre pela rede. Só se falhar (sem internet) mostramos a página offline estática.
  if (pedido.mode === 'navigate') {
    evento.respondWith(fetch(pedido).catch(() => caches.match(PAGINA_OFFLINE)));
    return;
  }

  if (!ehEstatico(url.pathname) || pedido.headers.has('range')) return;

  // Estático versionado: cache primeiro (o nome do arquivo muda quando o conteúdo muda).
  evento.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const guardado = await cache.match(pedido);
      if (guardado) return guardado;
      const resposta = await fetch(pedido);
      const cc = resposta.headers.get('cache-control') || '';
      if (resposta.ok && resposta.type === 'basic' && !/no-store|private/i.test(cc)) {
        cache.put(pedido, resposta.clone());
      }
      return resposta;
    }),
  );
});
