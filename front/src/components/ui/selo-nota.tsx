export interface SeloNotaProps {
  /** Nota média (0 a 5). */
  nota?: number | string | null;
  /** Alias compatível para `nota`. */
  media?: number | string | null;
  /** Total de avaliações reveladas. */
  total?: number | null;
  /** Força exibição como "Novo" / "Novo no Combina" (ex.: < 3 avaliações). */
  novoNoCombina?: boolean;
  /**
   * 'padrao': estrela serpentina + "4,9 (128)" ou selo serpentina "Novo";
   * 'compacto': estrela 13px + "4,9 (128)" ou "Novo";
   * 'conta': estrela 15px + "4,9 · 128 avaliações" ou "Novo no Combina";
   * 'sobreFoto': pílula branca sobre foto com estrela serpentina;
   * 'claro': texto branco sobre capa escura com estrela serpentina;
   * 'inline': mesmo visual compacto inline.
   */
  variante?: 'padrao' | 'compacto' | 'conta' | 'sobreFoto' | 'claro' | 'inline';
  /** 'padrao': mostra total por extenso; 'compacto': "(128)" / "Novo"; 'mini': só nota "4,9" / "Novo". */
  modo?: 'padrao' | 'compacto' | 'mini';
  rotuloSemNota?: string;
  className?: string;
  testId?: string;
}

/**
 * Selo de nota do Combina: estrela serpentina (#FFC23D), nota em Bricolage 600 e total em muted.
 * Regra de contraste: serpentina nunca vai como texto sobre branco — no selo "Novo" o texto é tinta ameixa (#22163A).
 * Regra de negócio (f11-01): com menos de 3 avaliações reveladas, exibe "Novo" / "Novo no Combina" em vez da nota.
 */
export function SeloNota({
  nota,
  media,
  total,
  novoNoCombina,
  variante = 'padrao',
  modo,
  rotuloSemNota,
  className = '',
  testId,
}: SeloNotaProps) {
  const bruto = nota !== undefined ? nota : media;
  const valor = bruto === null || bruto === undefined || bruto === '' ? null : Number(bruto);
  const temTotal = total !== undefined && total !== null;
  const totalNum = temTotal ? total : 0;
  const menosQueTres = temTotal && totalNum < 3;
  const ehNovo =
    novoNoCombina === true ||
    valor === null ||
    !Number.isFinite(valor) ||
    menosQueTres;

  const modoEfetivo =
    modo ?? (variante === 'conta' ? 'padrao' : variante === 'compacto' || variante === 'inline' ? 'compacto' : 'compacto');

  if (ehNovo) {
    if (variante === 'conta') {
      return (
        <span
          data-testid={testId ?? 'selo-nota'}
          aria-label={rotuloSemNota ?? 'Novo no Combina'}
          className={`inline-flex items-center gap-1.5 rounded-full bg-combina-serpentina px-2.5 py-0.5 text-xs font-bold leading-4 text-[#22163A] ${className}`}
        >
          <span>{rotuloSemNota ?? 'Novo no Combina'}</span>
        </span>
      );
    }
    const rotuloNovo =
      rotuloSemNota ?? (modoEfetivo === 'padrao' ? 'Novo no Combina' : 'Novo');
    return (
      <span
        data-testid={testId ?? 'selo-nota'}
        aria-label="Novo no Combina"
        className={`inline-flex items-center whitespace-nowrap rounded-full bg-combina-serpentina px-2 py-0.5 text-[11px] font-bold leading-4 text-[#22163A] ${className}`}
      >
        {rotuloNovo}
      </span>
    );
  }

  const formatada = valor!.toFixed(1).replace('.', ',');
  const plural = totalNum === 1 ? 'avaliação' : 'avaliações';
  const tamanhoEstrela = variante === 'compacto' || variante === 'inline' || modoEfetivo === 'mini' ? 13 : 15;
  const textoTotal =
    !temTotal || modoEfetivo === 'mini'
      ? null
      : modoEfetivo === 'padrao' || variante === 'conta'
        ? `· ${totalNum} ${plural}`
        : `(${totalNum})`;

  const envoltorio =
    variante === 'sobreFoto'
      ? 'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1 leading-none text-[#22163A] shadow-card'
      : variante === 'claro'
        ? 'inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/15 px-2.5 py-1 leading-none text-white backdrop-blur-sm'
        : 'inline-flex items-center gap-1 whitespace-nowrap leading-none';

  const corNota =
    variante === 'sobreFoto'
      ? 'text-[#22163A]'
      : variante === 'claro'
        ? 'text-white'
        : 'text-combina-dark';

  const corTotal =
    variante === 'sobreFoto'
      ? 'text-[#44365C]'
      : variante === 'claro'
        ? 'text-white/85'
        : 'text-combina-text-muted';

  return (
    <span
      data-testid={testId ?? 'selo-nota'}
      aria-label={`Nota ${formatada} de 5${temTotal ? ` com ${totalNum} ${plural}` : ''}`}
      className={`${envoltorio} ${className}`}
    >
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
      <span
        className={`font-display font-semibold tabular-nums ${corNota} ${
          variante === 'compacto' || variante === 'inline' || modoEfetivo === 'mini' ? 'text-[13px]' : 'text-sm'
        }`}
      >
        {formatada}
      </span>
      {textoTotal ? (
        <span
          className={`tabular-nums ${corTotal} ${
            variante === 'compacto' || variante === 'inline' ? 'text-xs' : 'text-[13px]'
          }`}
        >
          {textoTotal}
        </span>
      ) : null}
    </span>
  );
}
