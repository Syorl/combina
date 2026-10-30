'use client';

import { useEffect, useId, useState } from 'react';
import { Icone, Logo } from '@/components/ui/icones';

interface EventoInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CHAVE = 'combina:instalar-app';
const SILENCIO_MS = 30 * 24 * 60 * 60 * 1000; // depois de "Agora não", só volta a perguntar em 30 dias
const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

// Só a preferência (data da dispensa) fica guardada; nenhum dado de conta.
const dispensadoRecentemente = () => {
  try {
    const t = Number(localStorage.getItem(CHAVE));
    return Number.isFinite(t) && t > 0 && Date.now() - t < SILENCIO_MS;
  } catch {
    return false;
  }
};
const lembrarDispensa = () => {
  try {
    localStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    /* sem armazenamento: pergunta de novo na próxima visita */
  }
};

const jaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const ehIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const PASSOS_IOS = [
  ['Compartilhar', 'Toque no botão Compartilhar, na barra do Safari.'],
  ['Adicionar à Tela de Início', 'Role a lista e escolha "Adicionar à Tela de Início".'],
  ['Adicionar', 'Toque em "Adicionar", no canto de cima.'],
] as const;

/** Folha "Instale o Combina": Android/desktop pelo `beforeinstallprompt`, iPhone por instruções (o Safari não tem o evento). */
export function InstalarApp() {
  const titulo = useId();
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState<'android' | 'iphone'>('android');

  useEffect(() => {
    const bloqueado = jaInstalado() || dispensadoRecentemente();
    let tempo: ReturnType<typeof setTimeout> | undefined;
    if (!bloqueado && ehIos()) {
      tempo = setTimeout(() => {
        setAba('iphone');
        setAberto(true);
      }, 4000);
    }
    const aoOferecer = (e: Event) => {
      e.preventDefault(); // guardamos o evento para abrir só quando a folha aparecer
      setEvento(e as EventoInstalacao);
      if (!bloqueado) tempo = setTimeout(() => setAberto(true), 4000);
    };
    const aoInstalar = () => setAberto(false);
    // Pedido explícito (menu da conta): abre a folha mesmo se a pessoa já tinha dispensado antes.
    const aoPedir = () => {
      if (ehIos()) setAba('iphone');
      setAberto(true);
    };
    window.addEventListener('combina:instalar', aoPedir);
    window.addEventListener('beforeinstallprompt', aoOferecer);
    window.addEventListener('appinstalled', aoInstalar);
    return () => {
      clearTimeout(tempo);
      window.removeEventListener('combina:instalar', aoPedir);
      window.removeEventListener('beforeinstallprompt', aoOferecer);
      window.removeEventListener('appinstalled', aoInstalar);
    };
  }, []);

  function dispensar() {
    lembrarDispensa();
    setAberto(false);
  }

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    setEvento(null);
    if (outcome === 'dismissed') lembrarDispensa();
    setAberto(false);
  }

  if (!aberto) return null;
  return (
    <div
      role="dialog"
      aria-labelledby={titulo}
      onKeyDown={(e) => e.key === 'Escape' && dispensar()}
      className="anim-subir fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md rounded-t-3xl border border-combina-border-base bg-combina-surface p-5 shadow-dropdown md:inset-x-auto md:bottom-6 md:right-6 md:rounded-3xl"
    >
      <div className="flex items-start gap-3">
        <Logo />
        <div className="flex-1">
          <h2 id={titulo} className="text-lg font-extrabold">Instale o Combina</h2>
          <p className="text-sm text-combina-text-muted">Abre em tela cheia, como um app.</p>
        </div>
        <button type="button" onClick={dispensar} aria-label="Fechar" className={`flex size-11 items-center justify-center rounded-full hover:bg-combina-background ${foco}`}>
          <Icone nome="fechar" />
        </button>
      </div>

      <div role="tablist" aria-label="Seu aparelho" className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-combina-background p-1">
        {(['android', 'iphone'] as const).map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            id={`${titulo}-${a}`}
            aria-selected={aba === a}
            aria-controls={`${titulo}-painel`}
            onClick={() => setAba(a)}
            className={`min-h-11 rounded-lg text-sm font-bold ${aba === a ? 'bg-white text-combina-dark shadow-card' : 'text-combina-text-muted'} ${foco}`}
          >
            {a === 'android' ? 'Android' : 'iPhone'}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${titulo}-painel`} aria-labelledby={`${titulo}-${aba}`} className="mt-4 flex flex-col gap-3">
        {aba === 'android' ? (
          evento ? (
            <p className="text-sm text-combina-text-subtle">Toque em Instalar para colocar o Combina na tela inicial.</p>
          ) : (
            <p className="text-sm text-combina-text-subtle">Abra o menu do navegador (os três pontinhos) e escolha &quot;Instalar app&quot; ou &quot;Adicionar à tela inicial&quot;.</p>
          )
        ) : (
          <ol className="flex flex-col gap-2">
            {PASSOS_IOS.map(([nome, texto], i) => (
              <li key={nome} className="flex items-start gap-3 text-sm">
                <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-combina-primary-light font-extrabold text-combina-primary-dark">{i + 1}</span>
                <span><strong>{nome}.</strong> {texto}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {aba === 'android' && evento ? (
          <button type="button" onClick={instalar} className={`inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover ${foco}`}>
            Instalar
          </button>
        ) : null}
        <button type="button" onClick={dispensar} className={`inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border-[1.5px] border-combina-border-focus bg-white px-6 font-bold ${foco}`}>
          Agora não
        </button>
      </div>
    </div>
  );
}
