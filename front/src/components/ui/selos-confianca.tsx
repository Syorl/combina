'use client';

import { useId } from 'react';

export type TipoSelo = 'verificado' | 'rapido';

/**
 * Desenhos próprios dos selos (16 px, `currentColor`).
 * - Verificado: um carimbo de oito pontas, com o check vazado. Lembra o selo de um documento conferido.
 * - Responde rápido: um mostrador de relógio com a fatia das 2 primeiras horas preenchida, que é a regra do selo.
 */
export function DesenhoSelo({ tipo, tamanho = 16, className }: { tipo: TipoSelo; tamanho?: number; className?: string }) {
  if (tipo === 'verificado') {
    return (
      <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" className={className}>
        <path
          fill="currentColor"
          d="M12 1.5l2.3 1.9 2.9-.6 1.1 2.8 2.8 1.1-.6 2.9 1.9 2.3-1.9 2.3.6 2.9-2.8 1.1-1.1 2.8-2.9-.6L12 22.5l-2.3-1.9-2.9.6-1.1-2.8-2.8-1.1.6-2.9L1.6 12l1.9-2.3-.6-2.9 2.8-1.1 1.1-2.8 2.9.6z"
        />
        <path d="M8 12.2l2.7 2.7L16.2 9.3" fill="none" stroke="var(--selo-vazado, #fff)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      {/* Fatia de 60° (2 h num mostrador de 12 h), do meio-dia até as 2. */}
      <path d="M12 12V5.2A6.8 6.8 0 0 1 17.9 8.6z" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

const TEXTOS: Record<TipoSelo, { rotulo: string; titulo: string; texto: string; nota: string }> = {
  verificado: {
    rotulo: 'Verificado',
    titulo: 'Empresa verificada',
    texto: 'A equipe do Combina conferiu o CNPJ, a razão social, o telefone e o comprovante de endereço desta empresa.',
    nota: 'O selo confirma quem é o fornecedor. Para saber como é o serviço, veja as avaliações.',
  },
  rapido: {
    rotulo: 'Responde rápido',
    titulo: 'Responde rápido',
    texto: 'Nos últimos 30 dias, metade dos pedidos recebeu a primeira resposta em menos de 2 horas.',
    nota: 'O cálculo é automático e muda se o tempo de resposta subir.',
  },
};

const CORES: Record<TipoSelo, string> = {
  verificado: 'bg-combina-info-bg text-combina-info-text [--selo-vazado:var(--color-combina-info-bg)]',
  rapido: 'bg-combina-success-bg text-combina-success-text',
};

/**
 * Selo de confiança com a explicação num popup (`popover` nativo: Esc e clique fora fecham sem JS extra).
 * Com suporte a anchor positioning o popup sai colado ao selo; sem suporte, aparece centralizado na tela.
 * `sobreFoto`: fundo branco, para ficar legível sobre a capa ou a foto.
 */
export function SeloConfianca({ tipo, sobreFoto = false, className = '' }: { tipo: TipoSelo; sobreFoto?: boolean; className?: string }) {
  const id = `selo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const t = TEXTOS[tipo];
  const cor = sobreFoto ? 'border border-combina-border-base bg-combina-surface text-combina-dark [--selo-vazado:var(--color-combina-surface)]' : CORES[tipo];
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`${t.rotulo}: o que significa`}
        style={{ anchorName: `--${id}` } as React.CSSProperties}
        className={`selo-confianca relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold sm:min-h-7 sm:px-2.5 sm:py-1 ${cor} ${className}`}
      >
        <DesenhoSelo tipo={tipo} tamanho={14} className={sobreFoto ? (tipo === 'verificado' ? 'text-combina-info-text' : 'text-combina-success-text') : undefined} />
        {t.rotulo}
      </button>
      <div id={id} popover="auto" role="dialog" aria-label={t.titulo} className="selo-pop" style={{ positionAnchor: `--${id}` } as React.CSSProperties}>
        <div className="flex items-start gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${CORES[tipo]}`}>
            <DesenhoSelo tipo={tipo} tamanho={22} />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-[15px] font-extrabold leading-5 text-combina-dark">{t.titulo}</p>
            <p className="text-sm leading-5 text-combina-text-subtle">{t.texto}</p>
            <p className="text-xs leading-4 text-combina-text-muted">{t.nota}</p>
          </div>
        </div>
      </div>
    </>
  );
}

/** Os dois selos juntos, só os que se aplicam. */
export function SelosConfianca({ verificado, respondeRapido, sobreFoto, className = '' }: { verificado?: boolean; respondeRapido?: boolean; sobreFoto?: boolean; className?: string }) {
  if (!verificado && !respondeRapido) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      {verificado ? <SeloConfianca tipo="verificado" sobreFoto={sobreFoto} /> : null}
      {respondeRapido ? <SeloConfianca tipo="rapido" sobreFoto={sobreFoto} /> : null}
    </span>
  );
}
