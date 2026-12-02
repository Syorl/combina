'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

export interface PassoRoteiro {
  id: number;
  tempo: string;
  papel: string;
  titulo: string;
  descricao: string;
  href: string;
}

export const PASSOS_ROTEIRO: PassoRoteiro[] = [
  {
    id: 1,
    tempo: '0:00–0:40',
    papel: 'Visitante',
    titulo: 'Página Inicial & Cenários',
    descricao: 'Página pública: celular trocando de tela, busca, categorias e números vivos.',
    href: '/',
  },
  {
    id: 2,
    tempo: '0:40–1:40',
    papel: 'Organizadora',
    titulo: 'Encontrar Fornecedores',
    descricao: 'Popup de localização por bairro, mapa, filtro por data e loja do Atelier Buffet.',
    href: '/fornecedores/sp/sao-paulo',
  },
  {
    id: 3,
    tempo: '1:40–3:00',
    papel: 'Organizadora',
    titulo: 'Comparador & Contrato',
    descricao: 'Comparador de propostas lado a lado, pagamento do sinal Pix e contrato assinado.',
    href: '/organizador/eventos',
  },
  {
    id: 4,
    tempo: '3:00–3:40',
    papel: 'Mensagens',
    titulo: 'Conversas em Tempo Real',
    descricao: 'Mensagens instantâneas via socket, selo de não lidas e arquivar arrastando.',
    href: '/conversas',
  },
  {
    id: 5,
    tempo: '3:40–4:40',
    papel: 'Fornecedor',
    titulo: 'Painel, Métricas & Agenda',
    descricao: 'Métricas de conversão, agenda com bloqueio de datas e gestão de pedidos.',
    href: '/fornecedor/painel',
  },
  {
    id: 6,
    tempo: '4:40–5:30',
    papel: 'Conta',
    titulo: 'Segurança & Acabamento',
    descricao: 'Modo escuro, aparelhos conectados, notificações push e privacidade LGPD.',
    href: '/conta',
  },
  {
    id: 7,
    tempo: '5:30–6:00',
    papel: 'Admin',
    titulo: 'Caixa de Atenção & Moderação',
    descricao: 'Caixa "Precisa da sua atenção", moderação de denúncias e métricas da plataforma.',
    href: '/admin/atencao',
  },
  {
    id: 8,
    tempo: 'Extra',
    papel: 'Combina Agora',
    titulo: 'Pedidos Agora & Link da Galera',
    descricao: 'Fornecedores abertos hoje, entrega imediata e votação em grupo com divisão de conta.',
    href: '/agora',
  },
];

function lerRecolhido(): boolean {
  try {
    return localStorage.getItem('combina_demo_recolhido') === '1';
  } catch {
    return false;
  }
}

function lerPasso(): number {
  try {
    const salvo = localStorage.getItem('combina_demo_passo_idx');
    if (salvo !== null) {
      const idx = Number.parseInt(salvo, 10);
      if (!Number.isNaN(idx) && idx >= 0 && idx < PASSOS_ROTEIRO.length) {
        return idx;
      }
    }
  } catch {
    // vazio
  }
  return 0;
}

function lerModoApresentacao(): boolean {
  try {
    return localStorage.getItem('combina_modo_apresentacao') === '1';
  } catch {
    return false;
  }
}

function subscreverStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

export function PainelRoteiroDemo() {
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const recolhidoSalvo = useSyncExternalStore(subscreverStorage, lerRecolhido, () => false);
  const modoApresentacaoSalvo = useSyncExternalStore(subscreverStorage, lerModoApresentacao, () => false);
  const passoAtualIdxSalvo = useSyncExternalStore(subscreverStorage, lerPasso, () => 0);

  const [recolhidoManual, setRecolhidoManual] = useState<boolean | null>(null);
  const [modoApresentacaoManual, setModoApresentacaoManual] = useState<boolean | null>(null);
  const [passoAtualManual, setPassoAtualManual] = useState<number | null>(null);

  const recolhido = recolhidoManual ?? recolhidoSalvo;
  const modoApresentacao = modoApresentacaoManual ?? modoApresentacaoSalvo;
  const passoAtualIdx = passoAtualManual ?? passoAtualIdxSalvo;

  const pathname = usePathname();
  const router = useRouter();

  // Efeito de círculo que se expande a cada toque ou clique no modo apresentação
  useEffect(() => {
    if (!modoApresentacao) {
      document.documentElement.classList.remove('modo-apresentacao');
      return;
    }

    document.documentElement.classList.add('modo-apresentacao');

    const criarRipple = (e: MouseEvent | TouchEvent) => {
      let clientX = 0;
      let clientY = 0;

      if ('touches' in e && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if ('clientX' in e) {
        clientX = e.clientX;
        clientY = e.clientY;
      } else {
        return;
      }

      const ripple = document.createElement('span');
      ripple.className = 'ripple-apresentacao';
      ripple.style.left = `${clientX}px`;
      ripple.style.top = `${clientY}px`;
      document.body.appendChild(ripple);

      setTimeout(() => {
        ripple.remove();
      }, 550);
    };

    window.addEventListener('pointerdown', criarRipple, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', criarRipple);
    };
  }, [modoApresentacao]);

  const alternarModoApresentacao = () => {
    const novoValor = !modoApresentacao;
    setModoApresentacaoManual(novoValor);
    try {
      localStorage.setItem('combina_modo_apresentacao', novoValor ? '1' : '0');
    } catch {
      // Ignora erro
    }
  };

  const alternarRecolhido = () => {
    const novoValor = !recolhido;
    setRecolhidoManual(novoValor);
    try {
      localStorage.setItem('combina_demo_recolhido', novoValor ? '1' : '0');
    } catch {
      // Ignora erro
    }
  };

  const mudarPasso = (novoIdx: number) => {
    if (novoIdx < 0 || novoIdx >= PASSOS_ROTEIRO.length) return;
    setPassoAtualManual(novoIdx);
    try {
      localStorage.setItem('combina_demo_passo_idx', String(novoIdx));
    } catch {
      // Ignora erro
    }

    const destino = PASSOS_ROTEIRO[novoIdx].href;
    if (pathname !== destino) {
      router.push(destino);
    }
  };

  if (!montado) return null;

  const passoAtual = PASSOS_ROTEIRO[passoAtualIdx];

  // Versão Recolhida (Botão flutuante compacto)
  if (recolhido) {
    return (
      <div className="fixed right-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-[80] md:bottom-6 md:right-6 md:top-auto flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={alternarRecolhido}
          className="flex items-center gap-2 rounded-full border border-combina-border-base bg-combina-surface px-4 py-2 text-xs font-bold text-combina-dark shadow-dropdown hover:scale-105 active:scale-95 transition"
          title="Abrir Roteiro da Apresentação"
        >
          <span className="flex size-2 rounded-full bg-combina-primary animate-pulse" />
          <span aria-hidden="true">🎬</span>
          <span className="sr-only md:not-sr-only">Roteiro Demo ({passoAtualIdx + 1}/{PASSOS_ROTEIRO.length})</span>
        </button>
      </div>
    );
  }

  // Versão Expandida (Card flutuante completo)
  return (
    <aside
      aria-label="Roteiro da Apresentação"
      className="fixed right-4 top-[calc(4.5rem+env(safe-area-inset-top))] z-[80] md:bottom-4 md:top-auto w-[340px] max-w-[calc(100vw-32px)] rounded-3xl border border-combina-border-base bg-combina-surface/95 backdrop-blur-md p-4 shadow-dropdown text-combina-dark"
    >
      {/* Topo do Card */}
      <div className="flex items-center justify-between border-b border-combina-border-base pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-2 rounded-full bg-combina-primary" />
          <span className="text-xs font-black uppercase tracking-wider text-combina-text-muted">
            Roteiro da Demo
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Link
            href="/demo"
            className="rounded-lg px-2 py-1 text-[11px] font-bold text-combina-primary hover:bg-combina-primary-light transition"
          >
            Hub Demo
          </Link>
          <button
            type="button"
            onClick={alternarRecolhido}
            className="flex size-10 items-center justify-center rounded-lg text-combina-text-muted hover:bg-combina-background hover:text-combina-dark transition"
            aria-label="Recolher painel de demonstração"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Chave Modo Apresentação */}
      <div className="mt-3 flex items-center justify-between rounded-xl bg-combina-background px-3 py-2 text-xs">
        <span id="demo-modo-apresentacao-rotulo" className="font-semibold text-combina-dark">
          Modo apresentação
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={modoApresentacao}
          aria-labelledby="demo-modo-apresentacao-rotulo"
          onClick={alternarModoApresentacao}
          className={`relative inline-flex h-6 min-h-6 w-11 items-center rounded-full transition-colors ${
            modoApresentacao ? 'bg-combina-primary' : 'bg-combina-border-base'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block size-4 transform rounded-full bg-white transition-transform ${
              modoApresentacao ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Conteúdo do Passo Atual */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-bold text-combina-text-muted">
          <span>Passo {passoAtual.id} de {PASSOS_ROTEIRO.length}</span>
          <span>{passoAtual.tempo}</span>
        </div>

        <div className="mt-1">
          <span className="inline-block rounded-md bg-combina-primary-light px-1.5 py-0.5 text-[10px] font-extrabold text-combina-primary">
            {passoAtual.papel}
          </span>
          <p className="mt-1 font-display text-sm font-extrabold leading-snug text-combina-dark">
            {passoAtual.titulo}
          </p>
          <p className="mt-1 text-xs text-combina-text-muted leading-relaxed">
            {passoAtual.descricao}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Link
            href={passoAtual.href}
            className="flex-1 rounded-xl bg-combina-primary px-3 py-2 text-center text-xs font-extrabold text-combina-on-primary shadow-marca hover:bg-combina-primary-hover active:scale-95 transition"
          >
            Ir para esta tela
          </Link>
        </div>
      </div>

      {/* Navegação entre Passos */}
      <div className="mt-4 flex items-center justify-between border-t border-combina-border-base pt-3">
        <button
          type="button"
          onClick={() => mudarPasso(passoAtualIdx - 1)}
          disabled={passoAtualIdx === 0}
          className="rounded-lg px-2.5 py-1 text-xs font-bold text-combina-text-muted hover:bg-combina-background disabled:opacity-40 transition"
        >
          ← Anterior
        </button>

        <div className="flex items-center gap-0.5">
          {PASSOS_ROTEIRO.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => mudarPasso(idx)}
              aria-label={`Ir para passo ${p.id}: ${p.titulo}`}
              aria-current={idx === passoAtualIdx ? 'step' : undefined}
              className="flex size-6 min-h-6 min-w-6 items-center justify-center rounded-full hover:bg-combina-background transition"
              title={`Ir para ${p.titulo}`}
            >
              <span
                aria-hidden="true"
                className={`block h-2 rounded-full transition-all ${
                  idx === passoAtualIdx
                    ? 'bg-combina-primary w-4'
                    : 'w-2 bg-combina-border-focus'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => mudarPasso(passoAtualIdx + 1)}
          disabled={passoAtualIdx === PASSOS_ROTEIRO.length - 1}
          className="rounded-lg px-2.5 py-1 text-xs font-bold text-combina-primary hover:bg-combina-primary-light disabled:opacity-40 transition"
        >
          Próximo
        </button>
      </div>
    </aside>
  );
}
