import Link from 'next/link';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { ViewTransition } from 'react';
import { Reputacao, Selo, classeLink } from '@/components/ui/blocos';
import { SelosConfianca } from '@/components/ui/selos-confianca';
import { CoracaoFavorito } from '@/features/favoritos/coracao';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { Carrossel } from '@/components/ui/carrossel';
import { CATEGORIAS, formatarBRL, rotuloDistancia } from '@/lib/formatar';
import type { FornecedorPublico, FotoPublica } from '@/types/dominio';

/**
 * Cartão da busca: foto grande (4:3) com nota e distância sobre a imagem, carrossel de até 3 fotos (scroll-snap)
 * e, sem foto, a ilustração da categoria. A mídia é o elemento compartilhado que "viaja" para a capa da loja.
 */
export function CartaoFornecedor({ fornecedor: f, fotos, indice = 0, favorito = false }: { fornecedor: FornecedorPublico; fotos: FotoPublica[]; indice?: number; favorito?: boolean }) {
  const href = `/organizador/marketplace/${f.id}`;
  const principal = f.servicos[0]?.categoria ?? 'OUTROS';
  const nota = f.notaMedia === null || f.notaMedia === undefined ? 'Novo' : `★ ${f.notaMedia.toFixed(1).replace('.', ',')}`;
  const aDistancia = f.distanciaKm !== null && f.distanciaKm !== undefined ? rotuloDistancia(f.distanciaKm) : null;
  const imagens = fotos.slice(0, 3);

  return (
    <li className="anim-entrar overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow hover:shadow-marca focus-within:shadow-marca" style={{ ['--i' as string]: indice }}>
      <div className="relative">
        <ViewTransition name={`loja-${f.id}`} share="morph" default="none">
          <div className="aspect-[4/3] w-full overflow-hidden bg-combina-border-light">
            {imagens.length > 0 ? (
              <Carrossel rotulo={`Fotos de ${f.nomeComercial}`} classe="h-full w-full" classeLista="h-full w-full gap-0" degrade={false} compacto>
                {imagens.map((foto, i) => (
                  <li key={foto.id} className="h-full w-full">
                    {/* eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (webp) pela API; dimensões reservadas */}
                    <img
                      src={foto.urlMiniatura}
                      alt={i === 0 ? foto.descricaoAlt : foto.descricaoAlt}
                      width={foto.largura}
                      height={foto.altura}
                      loading={indice < 2 && i === 0 ? 'eager' : 'lazy'}
                      className="h-full w-full object-cover"
                    />
                  </li>
                ))}
              </Carrossel>
            ) : f.capaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (WebP 1920×640) pela API
              <img src={f.capaUrl} alt="" loading={indice < 2 ? 'eager' : 'lazy'} width={1920} height={640} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-combina-primary-light">
                <IlustracaoCategoria categoria={principal} className="size-24" />
              </div>
            )}
          </div>
        </ViewTransition>
        <div className="absolute right-3 top-3">
          <CoracaoFavorito fornecedorId={f.id} nome={f.nomeComercial} inicial={favorito} sobreFoto />
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-extrabold shadow-card">{nota}</span>
          {aDistancia ? <span className="rounded-full bg-combina-dark/90 px-2.5 py-1 text-xs font-bold text-white">{aDistancia}</span> : null}
        </div>
      </div>

      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center gap-3">
          <LogoFornecedor logoUrl={f.logoUrl} categoria={principal} tamanho="size-11" />
          <h3 className="text-lg font-extrabold tracking-[-0.2px]">
            <Link href={href} className="hover:underline">{f.nomeComercial}</Link>
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-combina-text-muted">
            {f.bairro ? `${f.bairro}, ` : ''}{f.cidade}/{f.uf}
          </span>
          <Selo>atende até {f.raioAtendimentoKm} km</Selo>
        </div>
        <SelosConfianca verificado={f.verificado} respondeRapido={f.respondeRapido} />
        <Reputacao notaMedia={f.notaMedia} totalAvaliacoes={f.totalAvaliacoes} cancelamentos={f.cancelamentosPeloFornecedor} />
        <p className="line-clamp-2 text-sm">{f.descricao}</p>
        {f.servicos.length > 0 ? (
          <p className="text-sm text-combina-text-muted">
            {f.servicos.map((s) => `${CATEGORIAS[s.categoria]}${s.precoBase ? ` (a partir de ${formatarBRL(s.precoBase)})` : ''}`).join(' · ')}
          </p>
        ) : null}
        <Link href={href} className={`${classeLink} inline-flex min-h-11 items-center`}>Ver detalhes e solicitar orçamento</Link>
      </div>
    </li>
  );
}
