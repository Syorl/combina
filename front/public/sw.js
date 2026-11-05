/* Service worker do Combina. Pequeno e conservador, de propósito:
 *  - guarda só arquivos estáticos versionados (/_next/static, /icones) e a página offline;
 *  - NUNCA guarda HTML de páginas, Server Actions, /bff, /api, /auth, /socket.io nem /arquivos:
 *    tudo isso pode ser autenticado ou mudar a cada pedido. Para essas requisições o SW nem interfere.
 * Ao mudar este arquivo, troque VERSAO: o navegador instala o novo SW e o app avisa "nova versão disponível". */
const VERSAO = 'v2';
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

/** Garante que o clique na notificação só abre caminhos relativos do próprio site. */
function urlInternaSegura(destino) {
  const padrao = new URL('/notificacoes', self.location.origin).href;
  if (typeof destino !== 'string') return padrao;
  const limpo = destino.trim();
  if (!/^\/(?!\/)/.test(limpo) || /[\u0000-\u001F\u007F\\]/.test(limpo)) return padrao;
  try {
    const u = new URL(limpo, self.location.origin);
    return u.origin === self.location.origin ? u.href : padrao;
  } catch {
    return padrao;
  }
}

self.addEventListener('push', (evento) => {
  let dados = { titulo: 'Combina', mensagem: 'Você recebeu uma nova atualização.', url: '/notificacoes', tipo: 'combina-aviso' };
  if (evento.data) {
    try {
      const json = evento.data.json();
      if (json && typeof json === 'object') {
        dados = {
          titulo: typeof json.titulo === 'string' && json.titulo.trim() ? json.titulo.trim() : dados.titulo,
          mensagem: typeof json.mensagem === 'string' ? json.mensagem : dados.mensagem,
          url: typeof json.url === 'string' ? json.url : typeof json.link === 'string' ? json.link : dados.url,
          tipo: typeof json.tipo === 'string' && json.tipo ? json.tipo : dados.tipo,
        };
      }
    } catch {
      const texto = evento.data.text();
      if (texto) dados.mensagem = texto;
    }
  }

  evento.waitUntil(
    self.registration.showNotification(dados.titulo, {
      body: dados.mensagem,
      icon: '/icones/icone-192.png',
      badge: '/icones/icone-192.png',
      tag: dados.tipo,
      data: { url: dados.url },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = urlInternaSegura(evento.notification && evento.notification.data ? evento.notification.data.url : '/notificacoes');

  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (janelas) => {
      for (const cliente of janelas) {
        if (cliente.url && cliente.url.startsWith(self.location.origin)) {
          if ('navigate' in cliente) {
            await cliente.navigate(destino).catch(() => {});
          }
          if ('focus' in cliente) {
            return cliente.focus();
          }
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(destino);
      }
      return undefined;
    }),
  );
});
