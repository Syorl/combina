import Link from 'next/link';
import { Suspense } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, Paginacao, Vazio, classeBotao, classeBotaoSecundario, classeLink, lerPagina } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { CartaoFornecedor } from '@/features/marketplace/cartao-fornecedor';
import { MapaComCartoes, type CartaoMapa } from '@/features/localizacao/mapa-cartoes';
import { CATEGORIAS, ehUuid, rotuloDistancia } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import { buscar } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import type { Categoria, Evento, FornecedorPublico, Pagina as PaginaApi } from '@/types/dominio';

interface Filtros {
  pagina?: string;
  categoria?: string;
  busca?: string;
  /** `1` = ignora a cidade escolhida e mostra todos os fornecedores. */
  todas?: string;
  /** `mapa` = mapa com cartões deslizáveis; padrão = lista. */
  vista?: string;
  /** Evento do organizador: a busca parte da cidade e do bairro dele. */
  eventoId?: string;
}

/** Monta a URL da busca mantendo os filtros atuais e trocando só o que mudou. */
function urlBusca(atual: Record<string, string | undefined>, troca: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...atual, ...troca })) if (v) q.set(k, v);
  const qs = q.toString();
  return `/organizador/marketplace${qs ? `?${qs}` : ''}`;
}

const chip = 'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-[1.5px] pl-1.5 pr-4 text-sm font-bold transition-colors';

export default async function Marketplace({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const categoria = f.categoria && f.categoria in CATEGORIAS ? (f.categoria as Categoria) : undefined;
  const busca = f.busca?.slice(0, 120);
  const pagina = lerPagina(f.pagina);
  const local = await lerLocal();
  const todas = f.todas === '1';
  // Vindo de um evento ("Buscar fornecedores perto do evento"), o ponto de partida é a cidade/bairro dele; só o dono vê o evento.
  const doEvento = f.eventoId && ehUuid(f.eventoId) && !todas ? await chamarApi<Evento & { bairroId?: string | null }>(`/eventos/${f.eventoId}`) : null;
  const ev = doEvento?.ok ? doEvento.dados : null;
  const eventoId = ev ? f.eventoId : undefined;
  const municipioId = todas ? undefined : (ev?.municipioId ?? local?.codigo);
  const bairroId = todas ? undefined : ev ? (ev.bairroId ?? undefined) : local?.bairro?.id;
  const rotuloLocal = ev ? `${ev.bairro ? `${ev.bairro}, ` : ''}${ev.cidade}, ${ev.uf}` : local ? `${local.bairro ? `${local.bairro.nome}, ` : ''}${local.rotulo}` : '';
  const vista = f.vista === 'mapa' ? 'mapa' : 'lista';
  const atuais = { eventoId, categoria, busca, todas: todas ? '1' : undefined, vista: vista === 'mapa' ? 'mapa' : undefined };

  const descricao = municipioId && (local || ev)
    ? <>Quem atende <strong className="font-bold text-combina-dark">{rotuloLocal}</strong>{ev ? <>, o local de {ev.nome}</> : null}, do mais perto para o mais longe.</>
    : local
      ? 'Mostrando fornecedores de todas as cidades.'
      : 'Escolha a sua cidade para ver quem atende o seu evento, do mais perto para o mais longe.';

  return (
    <Pagina
      titulo="Fornecedores"
      descricao={descricao}
      acoes={
        <>
          <Link href="/localizacao?voltar=/organizador/marketplace" className={`${classeBotaoSecundario} min-h-11 text-sm`}>
            <Icone nome="pino" tamanho={16} /> {local ? 'Mudar local' : 'Escolher cidade'}
          </Link>
          <nav aria-label="Modo de exibição" className="flex rounded-full bg-combina-surface p-1 shadow-card">
            {(['lista', 'mapa'] as const).map((v) => (
              <Link
                key={v}
                href={urlBusca(atuais, { vista: v === 'mapa' ? 'mapa' : undefined, pagina: undefined })}
                aria-current={vista === v ? 'page' : undefined}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors ${vista === v ? 'bg-combina-dark text-white' : 'text-combina-text-subtle hover:text-combina-dark'}`}
              >
                <Icone nome={v === 'lista' ? 'lista' : 'pino'} tamanho={15} /> {v === 'lista' ? 'Lista' : 'Mapa'}
              </Link>
            ))}
          </nav>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <form method="get" role="search" className="flex items-center gap-2 rounded-full bg-combina-surface p-1.5 pl-4 shadow-card focus-within:ring-2 focus-within:ring-combina-primary">
          {vista === 'mapa' ? <input type="hidden" name="vista" value="mapa" /> : null}
          {eventoId ? <input type="hidden" name="eventoId" value={eventoId} /> : null}
          {todas ? <input type="hidden" name="todas" value="1" /> : null}
          {categoria ? <input type="hidden" name="categoria" value={categoria} /> : null}
          <Icone nome="busca" tamanho={18} className="shrink-0 text-combina-text-muted" />
          <label htmlFor="busca" className="sr-only">Buscar fornecedor pelo nome</label>
          <input id="busca" name="busca" defaultValue={busca} maxLength={120} placeholder="Buscar pelo nome do fornecedor" className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-combina-dark outline-none placeholder:text-combina-text-muted" />
          <button type="submit" className={`${classeBotao} min-h-11 shrink-0 px-5 text-sm`}>Buscar</button>
        </form>

        <nav aria-label="Categorias" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <ul className="flex gap-2 pb-1 md:flex-wrap">
            <li>
              <Link href={urlBusca(atuais, { categoria: undefined, pagina: undefined })} aria-current={!categoria ? 'page' : undefined} className={`${chip} pl-4 ${!categoria ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`}>
                Todas
              </Link>
            </li>
            {(Object.entries(CATEGORIAS) as Array<[Categoria, string]>).map(([chave, nome]) => (
              <li key={chave}>
                <Link href={urlBusca(atuais, { categoria: chave, pagina: undefined })} aria-current={categoria === chave ? 'page' : undefined} className={`${chip} ${categoria === chave ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`}>
                  <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-combina-primary-light p-1"><IlustracaoCategoria categoria={chave} className="size-full" /></span>
                  {nome}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {local && !todas ? (
          <p className="text-sm text-combina-text-muted">
            <Link href={urlBusca({ categoria, busca, vista: atuais.vista }, { todas: '1' })} className={`${classeLink} inline-flex min-h-11 items-center`}>Ver de todas as cidades</Link>
          </p>
        ) : null}
        {local && todas ? (
          <p className="text-sm text-combina-text-muted">
            <Link href={urlBusca({ categoria, busca, vista: atuais.vista }, {})} className={`${classeLink} inline-flex min-h-11 items-center`}>Voltar para {rotuloLocal}</Link>
          </p>
        ) : null}
      </div>

      <Suspense fallback={<Carregando />} key={`${pagina}-${categoria}-${municipioId}-${bairroId}-${busca}-${vista}`}>
        <ListaFornecedores eventoId={eventoId} pagina={pagina} categoria={categoria} municipioId={municipioId} bairroId={bairroId} busca={busca} todas={todas} vista={vista} />
      </Suspense>
    </Pagina>
  );
}

async function ListaFornecedores(params: { eventoId?: string; pagina: number; categoria?: string; municipioId?: number; bairroId?: string; busca?: string; todas: boolean; vista: 'lista' | 'mapa' }) {
  const { eventoId, pagina, categoria, municipioId, bairroId, busca, todas, vista } = params;
  const resposta = await buscar<PaginaApi<FornecedorPublico>>('/fornecedores', {
    query: { pagina, porPagina: 10, categoria, municipioId, bairroId, busca },
  });

  // Mapa: um marcador por bairro (ou cidade) com fornecedores nesta página: o centro do bairro, nunca o endereço.
  const chaveLocal = (f: FornecedorPublico) => `${f.municipioId}|${f.bairro ?? ''}`;
  const porCidade = new Map<string, { latitude: number; longitude: number; cidade: string; uf: string; total: number }>();
  for (const f of resposta.dados) {
    const atual = porCidade.get(chaveLocal(f));
    if (atual) atual.total += 1;
    else porCidade.set(chaveLocal(f), { latitude: f.latitude, longitude: f.longitude, cidade: f.bairro ? `${f.bairro}, ${f.cidade}` : f.cidade, uf: f.uf, total: 1 });
  }
  const cidades = [...porCidade.keys()];
  const pontos = [...porCidade.values()].map((c) => ({
    latitude: c.latitude,
    longitude: c.longitude,
    rotulo: `${c.cidade}, ${c.uf}: ${c.total} ${c.total === 1 ? 'fornecedor' : 'fornecedores'} nesta página`,
  }));

  return (
    <>
      {resposta.dados.length === 0 ? (
        <Vazio
          icone="busca"
          acao={
            <div className="flex flex-wrap justify-center gap-2">
              {busca ? <Link href={urlBusca({ eventoId, categoria, todas: todas ? '1' : undefined }, {})} className={classeBotaoSecundario}>Limpar a busca</Link> : null}
              {categoria ? <Link href={urlBusca({ eventoId, busca, todas: todas ? '1' : undefined }, {})} className={classeBotaoSecundario}>Todas as categorias</Link> : null}
              {municipioId ? <Link href={urlBusca({ categoria, busca }, { todas: '1' })} className={classeBotao}>Ver de todas as cidades</Link> : null}
            </div>
          }
        >
          {busca ? <>Ninguém com &quot;{busca}&quot; no nome{municipioId ? ' atende essa região' : ''}. </> : null}
          {municipioId ? (bairroId ? 'Nenhum fornecedor atende esse bairro com esses filtros.' : 'Nenhum fornecedor atende essa cidade com esses filtros.') : 'Nenhum fornecedor encontrado com esses filtros.'}
          {' '}Tente afrouxar um filtro:
        </Vazio>
      ) : (
        vista === 'mapa' ? (
          <MapaComCartoes
            pontos={pontos}
            descricao={`Mapa com ${pontos.length} ${pontos.length === 1 ? 'cidade' : 'cidades'}: ${pontos.map((p) => p.rotulo).join('; ')}`}
            cartoes={resposta.dados.map<CartaoMapa>((x) => ({
              id: x.id,
              nome: x.nomeComercial,
              local: `${x.bairro ? `${x.bairro}, ` : ''}${x.cidade}/${x.uf}`,
              nota: x.notaMedia === null || x.notaMedia === undefined ? 'Novo' : `★ ${x.notaMedia.toFixed(1).replace('.', ',')}`,
              distancia: x.distanciaKm !== null && x.distanciaKm !== undefined ? rotuloDistancia(x.distanciaKm) : null,
              href: `/organizador/marketplace/${x.id}`,
              foto: x.fotos?.[0] ? { url: x.fotos[0].urlMiniatura, alt: x.fotos[0].descricaoAlt } : null,
              categoria: x.servicos[0]?.categoria ?? 'OUTROS',
              pontoIndice: cidades.indexOf(chaveLocal(x)),
            }))}
          />
        ) : (
        <>
          <p className="text-sm font-semibold text-combina-text-muted" aria-live="polite">
            {resposta.total} {resposta.total === 1 ? 'fornecedor encontrado' : 'fornecedores encontrados'}
          </p>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resposta.dados.map((fornecedor, i) => (
              <CartaoFornecedor key={fornecedor.id} fornecedor={fornecedor} fotos={fornecedor.fotos ?? []} indice={i} favorito={fornecedor.favorito ?? false} />
            ))}
          </ul>
        </>
        )
      )}
      <Paginacao
        base="/organizador/marketplace"
        pagina={resposta.pagina}
        totalPaginas={resposta.totalPaginas}
        params={{ eventoId, categoria, busca, todas: todas ? '1' : undefined, vista: vista === 'mapa' ? 'mapa' : undefined }}
      />
    </>
  );
}
