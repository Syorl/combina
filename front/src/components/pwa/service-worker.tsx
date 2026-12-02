'use client';

import { useEffect, useState } from 'react';
import { limparCacheOffline } from '@/lib/offline-cliente';

/**
 * Registra o service worker (só em produção) e avisa quando há uma versão nova esperando.
 * `usuario` é o id offline de quem está logado (ou null): o SW apaga as páginas guardadas de qualquer outra pessoa.
 */
export function RegistrarServiceWorker({ usuario }: { usuario: string | null }) {
  const [nova, setNova] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (!usuario) {
      void limparCacheOffline();
      return;
    }
    void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ tipo: 'USUARIO', usuario }));
  }, [usuario]);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let recarregando = false;
    // Na 1ª instalação o SW assume a página (clients.claim) sem que nada mude para quem está nela: recarregar ali
    // apagaria o que a pessoa estiver digitando. Só recarrega quando um SW já controlava a página (atualização).
    const tinhaControlador = Boolean(navigator.serviceWorker.controller);
    const aoTrocar = () => {
      if (recarregando || !tinhaControlador) return;
      recarregando = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', aoTrocar);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registro) => {
        // Só é "atualização" se já havia um SW controlando a página (na 1ª instalação não há o que avisar).
        const avisar = (sw: ServiceWorker | null) => {
          if (sw && navigator.serviceWorker.controller) setNova(sw);
        };
        avisar(registro.waiting);
        registro.addEventListener('updatefound', () => {
          const instalando = registro.installing;
          instalando?.addEventListener('statechange', () => {
            if (instalando.state === 'installed') avisar(instalando);
          });
        });
      })
      .catch(() => {
        /* sem service worker o site funciona igual, só sem o modo offline */
      });

    return () => navigator.serviceWorker.removeEventListener('controllerchange', aoTrocar);
  }, []);

  if (!nova) return null;
  return (
    <div role="status" className="anim-subir fixed inset-x-4 bottom-24 z-[55] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-combina-dark px-4 py-3 text-sm text-white shadow-card md:bottom-6">
      <p className="flex-1 font-medium">Nova versão disponível.</p>
      <button
        type="button"
        onClick={() => nova.postMessage({ tipo: 'SKIP_WAITING' })}
        className="min-h-11 rounded-xl bg-white px-4 font-bold text-combina-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Atualizar
      </button>
    </div>
  );
}
