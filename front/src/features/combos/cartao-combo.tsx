import Link from 'next/link';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import type { Combo } from '@/types/dominio';

/** Selo "Combo": duas peças que se encaixam (não depende de cor: tem texto). */
export function SeloCombo({ sobreFoto = false }: { sobreFoto?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${sobreFoto ? 'bg-white/90 text-combina-primary-dark shadow-card' : 'bg-combina-primary-light text-combina-primary-dark'}`}>
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
        <path d="M2 4h5v2.2a1.4 1.4 0 1 0 0 2.6V12H2zM9 4h5v8H9V8.8a1.4 1.4 0 1 1 0-2.6z" />
      </svg>
      Combo
    </span>
  );
}

const rotuloItem = (p: Combo['participantes'][number]) => (p.item?.categoria ? (CATEGORIAS[p.item.categoria as keyof typeof CATEGORIAS] ?? p.item.titulo) : (p.item?.titulo ?? 'Serviço'));

/**
 * Cartão do combo: capa, as lojas encaixadas lado a lado (logos sobrepostos com "+") e o total com desconto.
 * O desconto é do servidor; aqui só se exibe.
 */
export function CartaoCombo({ combo, href }: { combo: Combo; href?: string }) {
  const destino = href ?? `/organizador/combos/${combo.id}`;
  return (
    <Link href={destino} className="comprime group flex h-full flex-col overflow-hidden rounded-[24px] bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
      <div className="relative aspect-[16/9] overflow-hidden bg-combina-primary-light">
        {combo.capaMiniaturaUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- rota própria da API (imagem já otimizada)
          <img src={combo.capaMiniaturaUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div aria-hidden="true" className="combo-capa size-full" />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
        <span className="absolute left-3 top-3">
          <SeloCombo sobreFoto />
        </span>
        <span className="absolute bottom-3 right-3 rounded-full bg-combina-primary px-2.5 py-1 text-sm font-bold text-combina-on-primary shadow-marca">−{combo.descontoPercentual}%</span>
        <span className="absolute bottom-3 left-3 flex items-center">
          {combo.participantes.map((p, i) => (
            <span key={p.fornecedor.id} className="flex items-center" style={{ zIndex: 10 - i }}>
              {i > 0 ? (
                <span aria-hidden="true" className="-mx-1 grid size-5 place-items-center rounded-full bg-white text-[11px] font-bold text-combina-primary-dark shadow-card">
                  +
                </span>
              ) : null}
              <span className="rounded-[14px] border-2 border-white bg-white shadow-card">
                <LogoFornecedor logoUrl={p.fornecedor.logoUrl} tamanho="size-10" />
              </span>
            </span>
          ))}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-display text-[17px] font-bold leading-6 group-hover:underline">{combo.nome}</h3>
        <p className="text-sm text-combina-text-muted">
          {combo.participantes.map((p) => `${rotuloItem(p)} · ${p.fornecedor.nomeComercial}`).join('  +  ')}
        </p>
        {combo.totalComDesconto ? (
          <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
            <span className="text-xs text-combina-text-muted">a partir de</span>
            {combo.totalBase ? <s className="text-sm text-combina-text-muted">{formatarBRL(combo.totalBase)}</s> : null}
            <strong className="text-lg font-bold tabular-nums">{formatarBRL(combo.totalComDesconto)}</strong>
          </p>
        ) : (
          <p className="mt-auto pt-1 text-sm font-semibold text-combina-text-muted">Preço sob consulta, com {combo.descontoPercentual}% de desconto</p>
        )}
      </div>
    </Link>
  );
}

export function ListaCombos({ combos, href }: { combos: Combo[]; href?: (c: Combo) => string }) {
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
      {combos.map((c) => (
        <li key={c.id}>
          <CartaoCombo combo={c} href={href?.(c)} />
        </li>
      ))}
    </ul>
  );
}
