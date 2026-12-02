import Link from 'next/link';
import { Icone, type NomeIcone } from './icones';

const mesCurto = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'short' })
    .format(new Date(iso))
    .replace('.', '')
    .toLowerCase();

const diaDoMes = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit' }).format(new Date(iso));

const anoCurto = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date(iso));

export interface PropsIngresso {
  /** Data ISO do evento/pedido/contratação. Quando presente, vai em destaque no canhoto (dia em Bricolage 36 + mês abreviado). */
  data?: string | null;
  /** Ícone de fallback no canhoto quando não há data. */
  icone?: NomeIcone;
  titulo: React.ReactNode;
  detalhe?: React.ReactNode;
  valor?: React.ReactNode;
  status?: React.ReactNode;
  acoes?: React.ReactNode;
  /** Quando informado, o ingresso inteiro é clicável (com borda na --cor-acao e translate -2px no hover/foco). */
  href?: string;
  /** Momento orquestrado único: rasga levemente o picote (120 ms) quando o pedido é confirmado. */
  confirmado?: boolean;
  className?: string;
}

/**
 * Elemento-assinatura "Ingresso": para cartões de evento, pedido e contratação.
 * Dois corpos separados por um picote (vertical no desktop, horizontal no celular) com recortes semicirculares
 * via mask/radial-gradient. O canhoto exibe o dia em Bricolage 36 e o mês abreviado em minúsculas.
 */
export function Ingresso({
  data,
  icone = 'calendario',
  titulo,
  detalhe,
  valor,
  status,
  acoes,
  href,
  confirmado = false,
  className = '',
}: PropsIngresso) {
  const temData = Boolean(data && !Number.isNaN(new Date(data).getTime()));
  const anoAtual = new Date().getFullYear();
  const anoData = temData && data ? Number(anoCurto(data)) : null;

  const miolo = (
    <>
      <span className="ingresso-canhoto flex items-center justify-between gap-3 px-4 py-3 sm:w-[7.25rem] sm:shrink-0 sm:flex-col sm:justify-center sm:gap-0.5 sm:px-3 sm:py-4 sm:text-center">
        {temData && data ? (
          <span aria-hidden="true" className="flex items-baseline gap-1.5 sm:flex-col sm:items-center sm:gap-0.5">
            <span className="font-display text-[36px] font-bold leading-none tracking-[-0.02em] text-combina-primary-dark tabular-nums">
              {diaDoMes(data)}
            </span>
            <span className="text-sm font-semibold lowercase leading-4 text-combina-text-muted">
              {mesCurto(data)}
              {anoData && anoData !== anoAtual ? ` · ${anoData}` : ''}
            </span>
          </span>
        ) : (
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-[12px] bg-combina-primary-light text-combina-primary-dark">
            <Icone nome={icone} tamanho={20} />
          </span>
        )}
        {/* No celular o status acompanha o canhoto no topo para manter o corpo limpo. */}
        {status ? <span className="sm:hidden">{status}</span> : null}
      </span>

      <span className="ingresso-corpo flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-display text-[17px] font-bold leading-6 tracking-[-0.01em] text-combina-dark group-hover:underline">
            {titulo}
          </span>
          {detalhe ? <span className="truncate text-sm leading-5 text-combina-text-muted">{detalhe}</span> : null}
          {valor ? (
            <span className="mt-0.5 font-display text-base font-semibold leading-5 tabular-nums text-combina-dark sm:hidden">
              {valor}
            </span>
          ) : null}
          {acoes ? <span className="mt-2 flex flex-wrap items-center gap-2">{acoes}</span> : null}
        </span>

        {valor || status ? (
          <span className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
            {valor ? <span className="font-display text-base font-semibold leading-5 tabular-nums text-combina-dark">{valor}</span> : null}
            {status}
          </span>
        ) : null}

        {href ? (
          <Icone
            nome="chevronDireita"
            tamanho={18}
            className="hidden shrink-0 text-combina-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-combina-primary sm:block"
          />
        ) : null}
      </span>
    </>
  );

  const classesBase = `ingresso group ${href ? 'ingresso-clicavel comprime focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary' : ''} ${confirmado ? 'ingresso-rasga' : ''} ${className}`;

  if (href) {
    return (
      <Link href={href} className={`${classesBase} rounded-[18px]`}>
        {miolo}
      </Link>
    );
  }

  return <div className={classesBase}>{miolo}</div>;
}
