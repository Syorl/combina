/** Apaga as páginas guardadas para leitura offline (logout, troca de conta). Roda no navegador. */
export async function limparCacheOffline(): Promise<void> {
  try {
    navigator.serviceWorker?.controller?.postMessage({ tipo: 'USUARIO', usuario: null });
    if (typeof caches === 'undefined') return;
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith('combina-paginas-') || n === 'combina-meta').map((n) => caches.delete(n)));
  } catch {
    /* sem Cache API: nada guardado */
  }
}

/** Quando foi salva a cópia offline desta página (ms), perguntando ao service worker. */
export function perguntarSalvoEm(caminho: string): Promise<number | null> {
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker?.controller : null;
  if (!sw) return Promise.resolve(null);
  return new Promise((resolver) => {
    const canal = new MessageChannel();
    const limite = setTimeout(() => resolver(null), 1500);
    canal.port1.onmessage = (e) => {
      clearTimeout(limite);
      resolver(typeof e.data?.salvoEm === 'number' ? e.data.salvoEm : null);
    };
    sw.postMessage({ tipo: 'SALVO_EM', caminho }, [canal.port2]);
  });
}
