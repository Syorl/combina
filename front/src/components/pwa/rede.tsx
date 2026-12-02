'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from '@/components/ui/toasts';
import { perguntarSalvoEm } from '@/lib/offline-cliente';
import { Icone } from '@/components/ui/icones';

const assinar = (aoMudar: () => void) => {
  window.addEventListener('online', aoMudar);
  window.addEventListener('offline', aoMudar);
  return () => {
    window.removeEventListener('online', aoMudar);
    window.removeEventListener('offline', aoMudar);
  };
};

/** `true` quando o navegador diz que há rede. No servidor (e na hidratação) assume que há, para não piscar a faixa. */
export function useOnline() {
  return useSyncExternalStore(
    assinar,
    () => navigator.onLine,
    () => true,
  );
}

export const MENSAGEM_PRECISA_DE_REDE = 'Precisa de internet. Volta a funcionar quando a conexão voltar.';

/**
 * Faixa fixa "Você está sem conexão" e bloqueio amigável de envios enquanto estiver offline.
 * O bloqueio é central: qualquer formulário que não seja uma busca (method=get) ou marcado com
 * `data-offline-ok` é interrompido antes de sair do aparelho (login, proposta, pagamento, chat, upload...).
 * O que já está na tela continua legível e navegável.
 */
const hora = (ms: number) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(ms));

/** Botões de envio ficam desabilitados (para leitores de tela também) e explicam o motivo. */
function marcarBotoes(semRede: boolean) {
  const seletor = "form:not([method='get']):not([role='search']):not([data-offline-ok]) button[type='submit']";
  document.querySelectorAll<HTMLButtonElement>(seletor).forEach((b) => {
    if (semRede) {
      b.setAttribute('aria-disabled', 'true');
      b.dataset.tituloOriginal ??= b.title;
      b.title = MENSAGEM_PRECISA_DE_REDE;
    } else if (b.getAttribute('aria-disabled') === 'true') {
      b.removeAttribute('aria-disabled');
      b.title = b.dataset.tituloOriginal ?? '';
      delete b.dataset.tituloOriginal;
    }
  });
}

export function FaixaSemConexao() {
  const online = useOnline();
  const router = useRouter();
  const caminho = usePathname();
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvoEm, setSalvoEm] = useState<number | null>(null);
  const estavaOffline = useRef(false);

  useEffect(() => {
    document.documentElement.toggleAttribute('data-sem-rede', !online);
    marcarBotoes(!online);
    if (!online) {
      estavaOffline.current = true;
      // Hora da cópia desta página (a que o service worker guardou); sem cópia, a hora em que ela foi aberta.
      const aberta = Date.now();
      void perguntarSalvoEm(caminho).then((ms) => setSalvoEm(ms ?? aberta));
      const observador = new MutationObserver(() => marcarBotoes(true));
      observador.observe(document.body, { childList: true, subtree: true });
      return () => observador.disconnect();
    }
    if (estavaOffline.current) {
      estavaOffline.current = false;
      toast('De volta online');
      router.refresh();
    }
  }, [online, caminho, router]);

  useEffect(() => {
    if (online) return;
    const bloquear = (e: Event) => {
      const form = e.target as HTMLFormElement | null;
      if (!form || form.tagName !== 'FORM') return;
      const metodo = (form.getAttribute('method') ?? '').toLowerCase();
      if (metodo === 'get' || form.getAttribute('role') === 'search' || form.hasAttribute('data-offline-ok')) return;
      e.preventDefault();
      e.stopImmediatePropagation(); // antes do React: a Server Action nem chega a ser chamada
      setAviso(MENSAGEM_PRECISA_DE_REDE);
    };
    document.addEventListener('submit', bloquear, true);
    return () => {
      document.removeEventListener('submit', bloquear, true);
      setAviso(null); // a conexão voltou: o aviso de bloqueio perde o sentido
    };
  }, [online]);

  return (
    <>
      {!online ? (
        <div
          role="status"
          className="fixed inset-x-0 top-0 z-[60] flex h-[var(--altura-faixa)] items-center justify-center gap-2 bg-combina-dark px-4 text-center text-sm font-bold text-white"
        >
          <Icone nome="wifiOff" tamanho={18} />
          <span>{salvoEm ? `Você está offline — mostrando a última versão de ${hora(salvoEm)}` : 'Você está offline — mostrando a última versão salva'}</span>
        </div>
      ) : null}
      {!online && aviso ? (
        <div role="alert" className="anim-subir fixed inset-x-4 bottom-24 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-combina-danger-bg px-4 py-3 text-sm font-medium text-combina-danger-text shadow-card md:bottom-6">
          <Icone nome="wifiOff" tamanho={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{aviso}</p>
          <button type="button" onClick={() => setAviso(null)} className="min-h-11 px-2 font-bold underline">
            Entendi
          </button>
        </div>
      ) : null}
    </>
  );
}
