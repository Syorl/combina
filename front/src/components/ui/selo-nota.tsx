export interface SeloNotaProps {
  media: number | string | null | undefined;
  total?: number | null;
  novoNoCombina?: boolean;
  /** 'padrao': "★ 4,9 · 128 avaliações" / "Novo no Combina"; 'compacto': "★ 4,9 · 128" / "Novo"; 'mini': "★ 4,9" / "Novo". */
  modo?: 'padrao' | 'compacto' | 'mini';
  /** Aparência do selo. */
  variante?: 'padrao' | 'sobreFoto' | 'claro' | 'inline';
  className?: string;
  testId?: string;
}

const CLASSES_VARIANTE = {
  padrao:
    'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-combina-background px-2.5 py-0.5 text-xs font-bold text-combina-dark border border-combina-border-light',
  sobreFoto:
    'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1 text-xs font-extrabold text-[#16181d] shadow-card',
  claro:
    'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur-sm',
  inline:
    'inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold text-combina-dark',
} as const;

/**
 * Selo de reputação nos dois sentidos (estilo Uber/iFood).
 * Exibe "★ 4,9 · 128 avaliações" quando há 3+ avaliações reveladas, ou "Novo no Combina" / "Novo" caso contrário.
 */
export function SeloNota({
  media,
  total,
  novoNoCombina,
  modo = 'padrao',
  variante = 'padrao',
  className = '',
  testId,
}: SeloNotaProps) {
  const totalNum = typeof total === 'number' ? total : 0;
  const mediaNum = media === null || media === undefined || media === '' ? null : Number(media);
  const ehNovo =
    novoNoCombina !== undefined
      ? novoNoCombina || mediaNum === null || Number.isNaN(mediaNum)
      : mediaNum === null || Number.isNaN(mediaNum) || totalNum < 3;

  if (ehNovo) {
    const rotuloNovo = modo === 'padrao' ? 'Novo no Combina' : 'Novo';
    return (
      <span
        data-testid={testId ?? 'selo-nota'}
        aria-label="Novo no Combina"
        className={`${CLASSES_VARIANTE[variante]} ${variante === 'padrao' ? 'text-combina-text-subtle' : ''} ${className}`}
      >
        <span aria-hidden="true" className={variante === 'claro' ? 'text-white/90' : 'text-combina-primary'}>
          ★
        </span>
        <span>{rotuloNovo}</span>
      </span>
    );
  }

  const notaFormatada = mediaNum!.toFixed(1).replace('.', ',');
  const plural = totalNum === 1 ? 'avaliação' : 'avaliações';
  const ariaLabel = `Nota ${notaFormatada} de 5 com ${totalNum} ${plural}`;

  return (
    <span
      data-testid={testId ?? 'selo-nota'}
      aria-label={ariaLabel}
      className={`${CLASSES_VARIANTE[variante]} tabular-nums ${className}`}
    >
      <span aria-hidden="true" className={variante === 'claro' ? 'text-amber-300' : 'text-combina-primary'}>
        ★
      </span>
      <span className="font-extrabold">{notaFormatada}</span>
      {modo === 'padrao' && total !== undefined && total !== null ? (
        <span className={variante === 'claro' ? 'font-semibold text-white/85' : 'font-semibold text-combina-text-muted'}>
          · {totalNum} {plural}
        </span>
      ) : null}
      {modo === 'compacto' && total !== undefined && total !== null ? (
        <span className={variante === 'claro' ? 'font-semibold text-white/85' : 'font-semibold text-combina-text-muted'}>
          · {totalNum}
        </span>
      ) : null}
    </span>
  );
}
