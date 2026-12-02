import { ViewTransition } from 'react';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { SeloNota } from '@/components/ui/selo-nota';
import { CoracaoFavorito } from '@/features/favoritos/coracao';
import { SeloExcelencia } from '@/features/avaliacoes/indicadores';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { SelosConfianca } from '@/components/ui/selos-confianca';
import { CATEGORIAS } from '@/lib/formatar';
import type { FornecedorPublico } from '@/types/dominio';

/**
 * Capa da loja em primeiro plano: primeira foto do portfólio com degradê escuro só na base (para o texto),
 * nome e nota sobrepostos. Sem foto, a ilustração da categoria. É o destino do morph vindo do cartão da busca.
 */
/** A capa serve à loja logada e à pública (que não traz coordenadas nem favorito). */
type FornecedorDaCapa = Omit<FornecedorPublico, 'latitude' | 'longitude' | 'distanciaKm'>;

export function CapaLoja({ fornecedor: f, selo = false, favorito }: { fornecedor: FornecedorDaCapa; selo?: boolean; favorito?: boolean }) {
  const foto = f.fotos?.[0];
  const temImagem = Boolean(f.capaUrl || foto);
  const categoria = f.servicos[0]?.categoria ?? 'OUTROS';
  return (
    <section aria-label={`Capa de ${f.nomeComercial}`} className="-mx-4 md:mx-0">
      <ViewTransition name={`loja-${f.id}`} share="morph" default="none">
        <div className="relative h-[52dvh] max-h-[520px] min-h-72 w-full overflow-clip bg-combina-border-light md:rounded-3xl">
          {f.capaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada (WebP 1920×640) pela API
            <img src={f.capaUrl} alt="" width={1920} height={640} loading="eager" fetchPriority="high" className="capa-paralaxe absolute inset-0 h-full w-full object-cover" />
          ) : foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API; dimensões reservadas
            <img src={foto.url} alt={foto.descricaoAlt} width={foto.largura} height={foto.altura} loading="eager" fetchPriority="high" className="capa-paralaxe absolute inset-0 h-full w-full object-cover" />
          ) : (
            /* Sem foto: a ilustração fica no alto à direita, longe do nome (que ocupa a base). */
            <div className="capa-paralaxe absolute inset-0 flex items-start justify-end bg-combina-primary-light p-6 md:p-10">
              <IlustracaoCategoria categoria={categoria} className="size-28 md:size-40" />
            </div>
          )}
          {favorito !== undefined ? (
            <div className="absolute right-4 top-4 z-10">
              <CoracaoFavorito fornecedorId={f.id} nome={f.nomeComercial} inicial={favorito} sobreFoto />
            </div>
          ) : null}
          {/* Escurecimento só na base: o topo da foto fica limpo. */}
          <div aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-3/5 ${temImagem ? 'bg-gradient-to-t from-combina-dark/85 via-combina-dark/40 to-transparent' : ''}`} />
          <div className={`absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5 md:p-8 ${temImagem ? 'text-white' : 'text-combina-dark'}`}>
            <div className="flex items-center gap-3">
              <LogoFornecedor logoUrl={f.logoUrl} categoria={categoria} tamanho="size-14 md:size-16" />
              <p aria-hidden="true" className="text-3xl font-extrabold leading-9 tracking-[-0.6px] md:text-4xl">{f.nomeComercial}</p>
            </div>
            <p className="text-sm font-semibold">
              {f.bairro ? `${f.bairro} · ` : ''}{f.cidade}/{f.uf}
              {f.servicos.length > 0 ? ` · ${[...new Set(f.servicos.map((s) => CATEGORIAS[s.categoria]))].join(', ')}` : ''}
            </p>
            {selo || f.verificado || f.respondeRapido ? (
              <div className="flex flex-wrap gap-2">
                <SelosConfianca verificado={f.verificado} respondeRapido={f.respondeRapido} sobreFoto={temImagem} />
                {selo ? <SeloExcelencia /> : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <SeloNota
                media={f.notaMedia}
                total={f.totalAvaliacoes}
                modo="padrao"
                variante={temImagem ? 'claro' : 'padrao'}
              />
              {f.cancelamentosPeloFornecedor !== undefined ? (
                <span className={temImagem ? 'text-white/90' : f.cancelamentosPeloFornecedor > 0 ? 'text-combina-danger-text' : 'text-combina-text-muted'}>
                  {f.cancelamentosPeloFornecedor === 0
                    ? 'Nenhum cancelamento pelo fornecedor'
                    : `${f.cancelamentosPeloFornecedor} ${f.cancelamentosPeloFornecedor === 1 ? 'cancelamento' : 'cancelamentos'} pelo fornecedor`}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </ViewTransition>
    </section>
  );
}
