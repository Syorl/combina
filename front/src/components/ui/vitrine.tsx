import Link from 'next/link';
import { Carrossel } from './carrossel';
import { Icone, type NomeIcone } from './icones';
import { IlustracaoCategoria } from './ilustracoes';
import { LogoFornecedor } from './logo-fornecedor';
import { prefetchAgora } from '@/lib/rotas-agora';
import type { Categoria } from '@/types/dominio';

/**
 * Peças da vitrine (Início e telas do Agora): seção horizontal com título e "Ver todos", categoria em ícone redondo,
 * banner, cartão de loja compacto (carrossel) e cartão de loja em linha (lista vertical).
 * Tudo servidor-primeiro (sem estado); a rolagem horizontal é o `Carrossel`.
 */

export interface DadosLoja {
  href: string;
  nome: string;
  logoUrl?: string | null;
  capaUrl?: string | null;
  categoria?: Categoria | string | null;
  /** Rótulo da categoria (ex.: "Buffet"). */
  rotuloCategoria?: string | null;
  nota?: number | null;
  totalAvaliacoes?: number;
  /** Distância já formatada ("a 2,4 km", "No seu bairro"). */
  distancia?: string | null;
  /** Tempo já formatado ("30–40 min"). */
  tempo?: string | null;
  /** Taxa já formatada ("Entrega grátis", "Entrega R$ 6,00"). */
  taxa?: string | null;
  /** Linha extra quando não há tempo/taxa (ex.: "a partir de R$ 1.200"). */
  detalhe?: string | null;
}

const nota = (n?: number | null, total?: number) => (n === null || n === undefined || total === 0 ? null : n.toFixed(1).replace('.', ','));

function Nota({ valor, total }: { valor?: number | null; total?: number }) {
  const v = nota(valor, total);
  if (!v) return <span className="font-bold text-combina-primary-dark">Novo</span>;
  return (
    <span className="inline-flex items-center gap-0.5 font-extrabold text-combina-warning-text">
      <Icone nome="estrela" tamanho={13} fill="currentColor" strokeWidth={0} />
      <span className="sr-only">Nota </span>
      {v}
    </span>
  );
}

/** Seção com rolagem horizontal: título à esquerda, "Ver todos" à direita. Os filhos são `<li>`. */
export function SecaoHorizontal({ titulo, verTodos, children, classeLista = '' }: { titulo: string; verTodos?: string; children: React.ReactNode; classeLista?: string }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-[19px] font-extrabold leading-6 tracking-[-0.3px] md:text-[22px] md:leading-7">{titulo}</h2>
        {verTodos ? (
          <Link href={verTodos} className="inline-flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-bold text-combina-primary-dark hover:underline">
            Ver todos <Icone nome="chevronDireita" tamanho={16} />
          </Link>
        ) : null}
      </div>
      <Carrossel rotulo={titulo} classe="-mx-4 md:mx-0" classeLista={`px-4 pb-2 md:px-0 ${classeLista}`}>
        {children}
      </Carrossel>
    </section>
  );
}

/** Categoria em ícone redondo (carrossel do topo do Início). `destaque` pinta o círculo com a cor da marca (ex.: Agora). */
export function CategoriaRedonda({ href, rotulo, categoria, icone, destaque = false }: { href: string; rotulo: string; categoria?: Categoria; icone?: NomeIcone; destaque?: boolean }) {
  return (
    <li className="w-[76px] md:w-auto">
      <Link href={href} prefetch={prefetchAgora(href)} className="comprime group flex min-h-11 flex-col items-center gap-1.5 text-center text-xs font-bold leading-tight text-combina-dark">
        <span aria-hidden="true" className={`flex size-16 items-center justify-center rounded-full transition-shadow group-hover:shadow-marca ${destaque ? 'bg-combina-primary text-white' : 'bg-combina-primary-light'}`}>
          {categoria ? <IlustracaoCategoria categoria={categoria} className="size-11" /> : icone ? <Icone nome={icone} tamanho={28} /> : null}
        </span>
        {rotulo}
      </Link>
    </li>
  );
}

const TONS_BANNER = {
  escuro: 'bg-combina-dark text-white',
  marca: 'bg-combina-primary text-white',
  claro: 'bg-combina-primary-light text-combina-primary-dark',
} as const;

/** Banner da faixa de destaques: texto curto, uma ação e um selo opcional (ex.: "-20%"). */
export function Banner({ href, titulo, texto, acao, selo, tom = 'escuro', icone }: { href: string; titulo: string; texto?: string; acao: string; selo?: string; tom?: keyof typeof TONS_BANNER; icone?: NomeIcone }) {
  return (
    <li className="w-[86%] max-w-[26rem] md:w-[24rem]">
      <Link href={href} prefetch={prefetchAgora(href)} className={`comprime relative flex h-full min-h-[8.5rem] flex-col justify-between gap-3 overflow-hidden rounded-3xl p-5 shadow-card transition-shadow hover:shadow-marca ${TONS_BANNER[tom]}`}>
        {/* Os dois círculos do símbolo do Combina, ao fundo. */}
        <svg aria-hidden="true" viewBox="0 0 200 120" className="pointer-events-none absolute -bottom-8 -right-10 w-48 opacity-25" fill="none">
          <circle cx="80" cy="60" r="46" fill="currentColor" />
          <circle cx="122" cy="60" r="42" stroke="currentColor" strokeWidth="8" />
        </svg>
        <span className="relative flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-lg font-extrabold leading-6 tracking-[-0.3px]">{titulo}</span>
            {texto ? <span className="line-clamp-2 text-sm leading-5 opacity-85">{texto}</span> : null}
          </span>
          {selo ? <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-sm font-extrabold text-combina-primary-dark">{selo}</span> : icone ? <Icone nome={icone} tamanho={26} className="shrink-0 opacity-90" /> : null}
        </span>
        <span className="relative inline-flex items-center gap-1 text-sm font-extrabold">
          {acao} <Icone nome="chevronDireita" tamanho={16} />
        </span>
      </Link>
    </li>
  );
}

function Capa({ loja, classe }: { loja: DadosLoja; classe: string }) {
  return (
    <span className={`relative flex items-center justify-center overflow-hidden bg-combina-primary-light ${classe}`}>
      {loja.capaUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API
        <img src={loja.capaUrl} alt="" loading="lazy" width={1920} height={640} className="absolute inset-0 size-full object-cover" />
      ) : (
        <IlustracaoCategoria categoria={(loja.categoria ?? 'OUTROS') as Categoria} className="size-16" />
      )}
    </span>
  );
}

const meta = (loja: DadosLoja) => [loja.rotuloCategoria, loja.distancia].filter(Boolean).join(' • ');
const entrega = (loja: DadosLoja) => [loja.tempo, loja.taxa].filter(Boolean).join(' • ') || loja.detalhe || null;

/** Cartão compacto para as seções horizontais: capa, logo sobreposta, nome, nota e tempo/taxa. */
export function CartaoLojaMini({ loja }: { loja: DadosLoja }) {
  const linha = entrega(loja);
  return (
    <li className="w-[15rem]">
      <Link href={loja.href} prefetch={prefetchAgora(loja.href)} className="comprime group flex h-full flex-col overflow-hidden rounded-[20px] bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
        <Capa loja={loja} classe="h-24" />
        <span className="relative flex flex-col gap-0.5 px-3 pb-3 pt-6">
          <span className="absolute -top-6 left-3 rounded-xl bg-combina-surface p-0.5 shadow-card">
            <LogoFornecedor logoUrl={loja.logoUrl} categoria={loja.categoria} tamanho="size-11" />
          </span>
          <span className="truncate font-extrabold group-hover:underline">{loja.nome}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-combina-text-muted">
            <Nota valor={loja.nota} total={loja.totalAvaliacoes} />
            {meta(loja) ? <span className="truncate">• {meta(loja)}</span> : null}
          </span>
          {linha ? <span className="truncate text-xs font-semibold text-combina-text-subtle">{linha}</span> : null}
        </span>
      </Link>
    </li>
  );
}

/** Cartão em linha para a lista vertical: logo, nome, nota, categoria, distância, tempo e taxa. */
export function CartaoLojaLinha({ loja }: { loja: DadosLoja }) {
  const linha = entrega(loja);
  return (
    <li>
      <Link href={loja.href} prefetch={prefetchAgora(loja.href)} className="group flex min-h-20 items-center gap-3 rounded-[20px] p-2 transition-colors hover:bg-combina-surface md:bg-combina-surface md:p-3 md:shadow-card md:hover:shadow-marca">
        <LogoFornecedor logoUrl={loja.logoUrl} categoria={loja.categoria} tamanho="size-16" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-extrabold group-hover:underline">{loja.nome}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-combina-text-muted">
            <Nota valor={loja.nota} total={loja.totalAvaliacoes} />
            {meta(loja) ? <span className="truncate">• {meta(loja)}</span> : null}
          </span>
          {linha ? <span className="truncate text-[13px] font-semibold text-combina-text-subtle">{linha}</span> : null}
        </span>
        <Icone nome="chevronDireita" tamanho={18} className="shrink-0 text-combina-text-muted" />
      </Link>
    </li>
  );
}
