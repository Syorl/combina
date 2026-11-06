'use client';

import { useState } from 'react';
import { Icone } from './icones';

interface BotaoCompartilharProps {
  url?: string;
  titulo?: string;
  texto?: string;
  rotulo?: string;
  className?: string;
  iconeApenas?: boolean;
}

export function BotaoCompartilhar({
  url,
  titulo = 'Combina Eventos',
  texto = 'Confira no Combina!',
  rotulo = 'Compartilhar',
  className = '',
  iconeApenas = false,
}: BotaoCompartilharProps) {
  const [copiado, setCopiado] = useState(false);

  const lidarCompartilhar = async () => {
    const urlFinal = url || (typeof window !== 'undefined' ? window.location.href : '');

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: titulo,
          text: texto,
          url: urlFinal,
        });
        return;
      } catch (err: unknown) {
        // Se o usuário apenas cancelou o share nativo (AbortError), não faz nada
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback: cópia para o clipboard
    let copiou = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(urlFinal);
        copiou = true;
      } catch {
        copiou = false;
      }
    }

    if (!copiou && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = urlFinal;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        // Ignora
      }
    }

    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  };

  const estiloBase =
    className ||
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-4 py-2 text-sm font-bold text-combina-dark transition hover:bg-combina-background';

  return (
    <button
      type="button"
      onClick={lidarCompartilhar}
      data-testid="botao-compartilhar"
      aria-label={copiado ? 'Link copiado!' : rotulo}
      className={estiloBase}
    >
      <Icone nome={copiado ? 'check' : 'compartilhar'} tamanho={16} />
      {!iconeApenas && <span>{copiado ? 'Link copiado!' : rotulo}</span>}
    </button>
  );
}
