/**
 * Selo de nota do Combina: estrela serpentina (#FFC23D), nota em Bricolage 600 e total em muted.
 * Regra de contraste: serpentina nunca vai como texto sobre branco — no selo "Novo" o texto é tinta ameixa (#22163A).
 */
export function SeloNota({
  nota,
  total,
  variante = 'padrao',
  rotuloSemNota,
  className = '',
}: {
  nota: number | null | undefined;
  total?: number | null;
  variante?: 'padrao' | 'compacto' | 'conta';
  rotuloSemNota?: string;
  className?: string;
}) {
  const temNota = nota !== null && nota !== undefined && Number.isFinite(nota) && (total === undefined || total === null || total > 0);

  if (!temNota) {
    if (variante === 'conta') {
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-combina-text-muted ${className}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
            <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
          </svg>
          <span>{rotuloSemNota ?? 'Sem avaliações ainda'}</span>
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center rounded-full bg-combina-serpentina px-2 py-0.5 text-[11px] font-bold leading-4 text-[#22163A] ${className}`}>
        {rotuloSemNota ?? 'Novo'}
      </span>
    );
  }

  const formatada = nota.toFixed(1).replace('.', ',');
  const tamanhoEstrela = variante === 'compacto' ? 13 : 15;
  const textoTotal =
    total === undefined || total === null
      ? null
      : variante === 'conta'
        ? `${total} ${total === 1 ? 'avaliação' : 'avaliações'}`
        : `(${total})`;

  return (
    <span className={`inline-flex items-center gap-1 leading-none ${className}`}>
      <svg
        width={tamanhoEstrela}
        height={tamanhoEstrela}
        viewBox="0 0 24 24"
        fill="#FFC23D"
        stroke="#D4950A"
        strokeWidth="1"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
      </svg>
      <span className="sr-only">Nota </span>
      <span className={`font-display font-semibold tabular-nums text-combina-dark ${variante === 'compacto' ? 'text-[13px]' : 'text-sm'}`}>
        {formatada}
      </span>
      {textoTotal ? (
        <span className={`tabular-nums text-combina-text-muted ${variante === 'compacto' ? 'text-xs' : 'text-[13px]'}`}>
          {variante === 'conta' ? `· ${textoTotal}` : textoTotal}
        </span>
      ) : null}
    </span>
  );
}
