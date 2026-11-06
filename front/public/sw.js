/* Service worker do Combina. Pequeno e conservador, de propósito:
 *  - guarda os arquivos estáticos versionados (/_next/static, /icones) e a página offline;
 *  - guarda o HTML de uma LISTA FECHADA de páginas do próprio usuário (eventos, contratação e contrato,
 *    pedido do Agora, cronograma) para leitura sem internet (f9-13). Cada usuário tem o seu cache
 *    (`combina-paginas-<hash>`), identificado pela <meta name="combina-usuario"> que o servidor põe no HTML;
 *    ao sair (ou quando outra pessoa entra) os caches de páginas são apagados;
 *  - NUNCA guarda admin, Server Actions, /bff, /api, /auth, /socket.io, /arquivos nem respostas com Set-Cookie.
 * Ao mudar este arquivo, troque VERSAO: o navegador instala o novo SW e o app avisa "nova versão disponível". */
const VERSAO = 'v3';
const CACHE = `combina-estaticos-${VERSAO}`;
const PAGINA_OFFLINE = '/offline.html';
const PRE_CACHE = [PAGINA_OFFLINE, '/icones/icone-192.png', '/icones/icone-512.png'];
const PREFIXO_PAGINAS = 'combina-paginas-';
const CACHE_META = 'combina-meta';
const CHAVE_USUARIO = '/__combina/usuario';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** Só estas páginas podem ir para o cache offline. Todas são do próprio usuário (a API já restringe o acesso). */
const PAGINAS_OFFLINE = [
  new RegExp('^/painel$'),
  new RegExp(`^/organizador/eventos(/${UUID}(/(cronograma|tarefas|convidados|checkin))?)?$`),
  new RegExp(`^/(organizador|fornecedor)/contratacoes(/${UUID}(/contrato)?)?$`),
  new RegExp(`^/agora/pedidos(/${UUID})?$`),
  new RegExp('^/fornecedor/agora$'),
];
const podeGuardar = (caminho) => PAGINAS_OFFLINE.some((r) => r.test(caminho));

async function usuarioAtual() {
  const cache = await caches.open(CACHE_META);
  const r = await cache.match(CHAVE_USUARIO);
  return r ? r.text() : null;
}

async function definirUsuario(usuario) {
  const cache = await caches.open(CACHE_META);
  const nomes = await caches.keys();
  // Apaga as páginas de qualquer outra pessoa (ou de todos, quando ninguém está logado).
  await Promise.all(
    nomes.filter((n) => n.startsWith(PREFIXO_PAGINAS) && (!usuario || n !== PREFIXO_PAGINAS + usuario)).map((n) => caches.delete(n)),
  );
  if (usuario) await cache.put(CHAVE_USUARIO, new Response(usuario));
  else await cache.delete(CHAVE_USUARIO);
}

/** Lê o dono da página na <meta name="combina-usuario">; sem ela (deslogado), não guarda nada. */
function donoDoHtml(html) {
  const m = /<meta name="combina-usuario" content="([a-f0-9]{16,64})"/.exec(html);
  return m ? m[1] : null;
}

async function guardarCopia(resposta, caminho) {
  const html = await resposta.text();
  const dono = donoDoHtml(html);
  if (!dono) return;
  if ((await usuarioAtual()) !== dono) await definirUsuario(dono);
  const headers = new Headers(resposta.headers);
  headers.set('x-combina-salvo-em', String(Date.now()));
  headers.delete('set-cookie');
  const cache = await caches.open(PREFIXO_PAGINAS + dono);
  await cache.put(caminho, new Response(html, { status: 200, headers }));
}

/** Rede primeiro (a página sai em streaming); a cópia vai para o cache do dono em segundo plano.
 *  Sem rede, devolve a última cópia salva da pessoa logada. */
async function paginaDoUsuario(evento, caminho) {
  try {
    const resposta = await fetch(evento.request);
    if (resposta.ok && resposta.type === 'basic' && !resposta.redirected && !resposta.headers.has('set-cookie')) {
      evento.waitUntil(guardarCopia(resposta.clone(), caminho).catch(() => {}));
    }
    return resposta;
  } catch (erro) {
    const dono = await usuarioAtual();
    const guardada = dono ? await (await caches.open(PREFIXO_PAGINAS + dono)).match(caminho) : null;
    return guardada || (await caches.match(PAGINA_OFFLINE)) || Promise.reject(erro);
  }
}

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
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((n) => n.startsWith('combina-') && n !== CACHE && n !== CACHE_META && !n.startsWith(PREFIXO_PAGINAS))
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (evento) => {
  const dados = evento.data || {};
  if (dados.tipo === 'SKIP_WAITING') self.skipWaiting();
  // A página informa quem está logado (ou null ao sair): troca de pessoa ou logout apagam as páginas guardadas.
  if (dados.tipo === 'USUARIO') {
    const usuario = typeof dados.usuario === 'string' && /^[a-f0-9]{16,64}$/.test(dados.usuario) ? dados.usuario : null;
    evento.waitUntil(
      usuarioAtual().then((atual) => (atual === usuario && usuario ? undefined : definirUsuario(usuario))),
    );
  }
  // Quando foi salva a cópia desta página (para a faixa "mostrando a última versão de hh:mm").
  if (dados.tipo === 'SALVO_EM' && evento.ports && evento.ports[0]) {
    const porta = evento.ports[0];
    evento.waitUntil(
      (async () => {
        const dono = await usuarioAtual();
        const r = dono && typeof dados.caminho === 'string' ? await (await caches.open(PREFIXO_PAGINAS + dono)).match(dados.caminho) : null;
        porta.postMessage({ salvoEm: r ? Number(r.headers.get('x-combina-salvo-em')) || null : null });
      })(),
    );
  }
});

const ehEstatico = (caminho) => caminho.startsWith('/_next/static/') || caminho.startsWith('/icones/');

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return; // Server Actions e formulários são POST: ficam fora.
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: sempre pela rede. Páginas da lista do usuário têm cópia para ler offline;
  // as demais, sem internet, mostram a página offline estática.
  if (pedido.mode === 'navigate') {
    if (podeGuardar(url.pathname)) {
      evento.respondWith(paginaDoUsuario(evento, url.pathname));
      return;
    }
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
