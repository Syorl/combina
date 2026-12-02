import Link from 'next/link';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { ViewTransition } from 'react';
import { CoracaoFavorito } from '@/features/favoritos/coracao';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { Carrossel } from '@/components/ui/carrossel';
import { SelosConfianca } from '@/components/ui/selos-confianca';
import { SeloNota } from '@/components/ui/selo-nota';
import { CATEGORIAS, formatarBRL, rotuloDistancia } from '@/lib/formatar';
import type { FornecedorPublico, FotoPublica } from '@/types/dominio';

/** Menor preço conhecido: pacote ativo ("a partir de") ou preço-base de serviço. */
function precoMinimo(f: FornecedorPublico): string | null {
  const precos = [f.precoAPartirDe ?? NaN, ...f.servicos.map((s) => (s.precoBase ? Number(s.precoBase) : NaN))].filter((n) => Number.isFinite(n) && n > 0);
  return precos.length ? formatarBRL(Math.min(...precos).toFixed(2)) : null;
}

/**
 * Cartão da busca: foto (carrossel de até 3, scroll-snap) com nota e distância sobre a imagem; abaixo, nome, local,
 * selos e a faixa de preço "a partir de" em destaque. O nome cobre a área de texto do cartão (link único);
 * o carrossel e o coração ficam acima dele. A mídia é o elemento que "viaja" para a capa da loja.
 */
export function CartaoFornecedor({ fornecedor: f, fotos, indice = 0, favorito = false }: { fornecedor: FornecedorPublico; fotos: FotoPublica[]; indice?: number; favorito?: boolean }) {
  const href = `/organizador/marketplace/${f.id}`;
  const principal = f.servicos[0]?.categoria ?? 'OUTROS';
  const temNota = f.notaMedia !== null && f.notaMedia !== undefined && f.totalAvaliacoes > 0;
  const aDistancia = f.distanciaKm !== null && f.distanciaKm !== undefined ? rotuloDistancia(f.distanciaKm) : null;
  const imagens = fotos.slice(0, 3);
  const preco = precoMinimo(f);
  const categorias = [...new Set(f.servicos.map((s) => CATEGORIAS[s.categoria]))];

  return (
    <li className="anim-entrar flex flex-col overflow-hidden rounded-[18px] border border-combina-border-base bg-combina-surface transition-colors focus-within:border-[var(--cor-acao)] hover:border-[var(--cor-acao)]" style={{ ['--i' as string]: indice }}>
      <div className="relative">
        <ViewTransition name={`loja-${f.id}`} share="morph" default="none">
          <div className="aspect-[16/10] w-full overflow-hidden bg-combina-border-light">
            {imagens.length > 0 ? (
              <Carrossel rotulo={`Fotos de ${f.nomeComercial}`} classe="h-full w-full" classeLista="h-full w-full gap-0" degrade={false} compacto>
                {imagens.map((foto, i) => (
                  <li key={foto.id} className="h-full w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (webp) pela API; dimensões reservadas */}
                    <img src={foto.urlMiniatura} alt={foto.descricaoAlt} width={foto.largura} height={foto.altura} loading={indice < 2 && i === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
                  </li>
                ))}
              </Carrossel>
            ) : f.capaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (WebP 1920×640) pela API
              <img src={f.capaUrl} alt="" loading={indice < 2 ? 'eager' : 'lazy'} width={1920} height={640} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-combina-primary-light">
                <IlustracaoCategoria categoria={principal} className="size-20" />
              </div>
            )}
          </div>
        </ViewTransition>
        <div className="absolute right-3 top-3 z-10">
          <CoracaoFavorito fornecedorId={f.id} nome={f.nomeComercial} inicial={favorito} sobreFoto />
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-combina-dark">
            {temNota ? <SeloNota nota={f.notaMedia} total={f.totalAvaliacoes} variante="compacto" /> : 'Novo no Combina'}
          </span>
          {aDistancia ? <span className="rounded-full bg-combina-dark/90 px-2.5 py-1 text-xs font-bold text-white">{aDistancia}</span> : null}
        </div>
      </div>

      <div className="relative flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <LogoFornecedor logoUrl={f.logoUrl} categoria={principal} tamanho="size-11 shrink-0" />
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-extrabold leading-[22px] tracking-[-0.2px]">
              {/* O link cobre a área de texto do cartão; selos (com popup) ficam por cima. */}
              <Link href={href} className="after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-none">{f.nomeComercial}</Link>
            </h3>
            <p className="truncate text-[13px] leading-[18px] text-combina-text-muted">
              {f.bairro ? `${f.bairro}, ` : ''}{f.cidade}/{f.uf}, atende até {f.raioAtendimentoKm} km
            </p>
          </div>
        </div>
        <SelosConfianca verificado={f.verificado} respondeRapido={f.respondeRapido} />
        {f.cancelamentosPeloFornecedor > 0 ? (
          <p className="text-xs font-semibold text-combina-danger-text">
            {f.cancelamentosPeloFornecedor} {f.cancelamentosPeloFornecedor === 1 ? 'cancelamento' : 'cancelamentos'} pelo fornecedor
          </p>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-combina-border-light pt-3">
          <span className="line-clamp-1 text-[13px] text-combina-text-subtle">{categorias.join(', ') || 'Serviços para eventos'}</span>
          {preco ? (
            <span className="shrink-0 text-right leading-tight">
              <span className="block text-[11px] text-combina-text-muted">a partir de</span>
              <span className="text-[17px] font-extrabold tabular-nums">{preco}</span>
            </span>
          ) : (
            <span className="shrink-0 text-[13px] font-semibold text-combina-text-muted">Sob consulta</span>
          )}
        </div>
      </div>
    </li>
  );
}
