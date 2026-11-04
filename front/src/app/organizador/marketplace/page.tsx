import Link from 'next/link';
import { Suspense } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, Paginacao, Vazio, classeBotao, classeBotaoSecundario, classeLink, lerPagina } from '@/components/ui/blocos';
import { FolhaNoCelular } from '@/components/ui/folha-celular';
import { Icone } from '@/components/ui/icones';
import { CartaoFornecedor } from '@/features/marketplace/cartao-fornecedor';
import { MapaComCartoes, type CartaoMapa } from '@/features/localizacao/mapa-cartoes';
import { Dica } from '@/components/ui/dica';
import { CATEGORIAS, ehUuid, rotuloDistancia } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import { buscar } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import type { Evento, FornecedorPublico, Pagina as PaginaApi } from '@/types/dominio';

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

const campo = 'rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

/** No modo mapa, cidade e filtros ficam recolhidos para o mapa aparecer logo; na lista ficam abertos como sempre. */
function Recolhivel({ recolher, children }: { recolher: boolean; children: React.ReactNode }) {
  if (!recolher) return <>{children}</>;
  return (
    <details className="flex flex-col gap-4">
      <summary className="flex min-h-12 cursor-pointer items-center rounded-2xl bg-combina-surface px-4 text-sm font-bold shadow-card">Cidade e filtros</summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

export default async function Marketplace({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const categoria = f.categoria && f.categoria in CATEGORIAS ? f.categoria : undefined;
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
  const rotuloLocal = ev ? `${ev.bairro ? `${ev.bairro}, ` : ''}${ev.cidade}, ${ev.uf} (local do evento ${ev.nome})` : local ? `${local.bairro ? `${local.bairro.nome}, ` : ''}${local.rotulo}` : '';
  const vista = f.vista === 'mapa' ? 'mapa' : 'lista';

  return (
    <Pagina titulo="Fornecedores">
      <Recolhivel recolher={vista === 'mapa'}>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-combina-surface p-4 shadow-card">
        <Icone nome="pino" className="text-combina-primary" />
        {municipioId && (local || ev) ? (
          <p className="flex-1 text-sm">
            Fornecedores que atendem <strong>{rotuloLocal}</strong>, do mais perto para o mais longe.
          </p>
        ) : (
          <p className="flex-1 text-sm">
            {local ? 'Mostrando fornecedores de todas as cidades.' : 'Escolha a sua cidade para ver quem atende o seu evento, do mais perto para o mais longe.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href="/localizacao?voltar=/organizador/marketplace" className={`${classeBotaoSecundario} min-h-11 text-sm`}>
            {local ? 'Mudar local' : 'Escolher cidade'}
          </Link>
          {local && !todas ? (
            <Link href={`/organizador/marketplace?todas=1${categoria ? `&categoria=${categoria}` : ''}${busca ? `&busca=${encodeURIComponent(busca)}` : ''}`} className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>
              Ver todas as cidades
            </Link>
          ) : null}
          {local && todas ? (
            <Link href="/organizador/marketplace" className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Voltar para {rotuloLocal}</Link>
          ) : null}
        </div>
      </div>

      <FolhaNoCelular rotulo="Filtros" titulo="Filtrar fornecedores">
      <form method="get" className="grid grid-cols-1 gap-3 rounded-2xl bg-combina-surface p-4 shadow-card sm:grid-cols-2" role="search">
        {vista === 'mapa' ? <input type="hidden" name="vista" value="mapa" /> : null}
        {eventoId ? <input type="hidden" name="eventoId" value={eventoId} /> : null}
        {todas ? <input type="hidden" name="todas" value="1" /> : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="busca" className="text-sm font-semibold">Buscar por nome</label>
          <input id="busca" name="busca" defaultValue={busca} maxLength={120} className={campo} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="categoria" className="text-sm font-semibold">Categoria</label>
          <select id="categoria" name="categoria" defaultValue={categoria ?? ''} className={campo}>
            <option value="">Todas</option>
            {Object.entries(CATEGORIAS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>{rotulo}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className={classeBotao}>Filtrar</button>
        </div>
      </form>
      </FolhaNoCelular>
      </Recolhivel>

      <Dica id="busca" titulo="Ache quem atende a sua cidade">Escolha a cidade no topo e use os filtros. Troque para o mapa para ver onde cada fornecedor está.</Dica>

      <nav aria-label="Modo de exibição" className="flex gap-2">
        {(['lista', 'mapa'] as const).map((v) => (
          <Link
            key={v}
            href={`/organizador/marketplace?${new URLSearchParams({ ...(v === 'mapa' ? { vista: 'mapa' } : {}), ...(todas ? { todas: '1' } : {}), ...(categoria ? { categoria } : {}), ...(busca ? { busca } : {}) }).toString()}`}
            aria-current={vista === v ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-bold ${vista === v ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white'}`}
          >
            {v === 'lista' ? 'Lista' : 'Mapa'}
          </Link>
        ))}
      </nav>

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
            municipioId ? (
              <Link href="/organizador/marketplace?todas=1" className={classeBotaoSecundario}>Ver todas as cidades</Link>
            ) : undefined
          }
        >
          {municipioId ? (bairroId ? 'Nenhum fornecedor atende esse bairro com esses filtros.' : 'Nenhum fornecedor atende essa cidade com esses filtros.') : 'Nenhum fornecedor encontrado com esses filtros.'}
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
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
