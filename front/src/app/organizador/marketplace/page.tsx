import Link from 'next/link';
import { Suspense } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, Paginacao, Reputacao, Secao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink, lerPagina } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { MapaCarregavel } from '@/features/localizacao/mapa-carregavel';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import { buscar } from '@/lib/servidor';
import type { FornecedorPublico, Pagina as PaginaApi } from '@/types/dominio';

interface Filtros {
  pagina?: string;
  categoria?: string;
  busca?: string;
  /** `1` = ignora a cidade escolhida e mostra todos os fornecedores. */
  todas?: string;
}

const campo = 'rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const km = (v: number) => `${v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v)} km`;

export default async function Marketplace({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const categoria = f.categoria && f.categoria in CATEGORIAS ? f.categoria : undefined;
  const busca = f.busca?.slice(0, 120);
  const pagina = lerPagina(f.pagina);
  const local = await lerLocal();
  const todas = f.todas === '1';
  const municipioId = todas ? undefined : local?.codigo;

  return (
    <Pagina titulo="Fornecedores">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-combina-surface p-4 shadow-card">
        <Icone nome="pino" className="text-combina-primary" />
        {municipioId && local ? (
          <p className="flex-1 text-sm">
            Fornecedores que atendem <strong>{local.rotulo}</strong>, do mais perto para o mais longe.
          </p>
        ) : (
          <p className="flex-1 text-sm">
            {local ? 'Mostrando fornecedores de todas as cidades.' : 'Escolha a sua cidade para ver quem atende o seu evento, do mais perto para o mais longe.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href="/localizacao?voltar=/organizador/marketplace" className={`${classeBotaoSecundario} min-h-11 text-sm`}>
            {local ? 'Mudar cidade' : 'Escolher cidade'}
          </Link>
          {local && !todas ? (
            <Link href={`/organizador/marketplace?todas=1${categoria ? `&categoria=${categoria}` : ''}${busca ? `&busca=${encodeURIComponent(busca)}` : ''}`} className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>
              Ver todas as cidades
            </Link>
          ) : null}
          {local && todas ? (
            <Link href="/organizador/marketplace" className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Voltar para {local.rotulo}</Link>
          ) : null}
        </div>
      </div>

      <form method="get" className="grid grid-cols-1 gap-3 rounded-2xl bg-combina-surface p-4 shadow-card sm:grid-cols-2" role="search">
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

      <Suspense fallback={<Carregando />} key={`${pagina}-${categoria}-${municipioId}-${busca}`}>
        <ListaFornecedores pagina={pagina} categoria={categoria} municipioId={municipioId} busca={busca} todas={todas} />
      </Suspense>
    </Pagina>
  );
}

async function ListaFornecedores(params: { pagina: number; categoria?: string; municipioId?: number; busca?: string; todas: boolean }) {
  const { pagina, categoria, municipioId, busca, todas } = params;
  const resposta = await buscar<PaginaApi<FornecedorPublico>>('/fornecedores', {
    query: { pagina, porPagina: 10, categoria, municipioId, busca },
  });

  // Mapa: um marcador por cidade com fornecedores nesta página (o centro da cidade, nunca endereço).
  const porCidade = new Map<number, { latitude: number; longitude: number; cidade: string; uf: string; total: number }>();
  for (const f of resposta.dados) {
    const atual = porCidade.get(f.municipioId);
    if (atual) atual.total += 1;
    else porCidade.set(f.municipioId, { latitude: f.latitude, longitude: f.longitude, cidade: f.cidade, uf: f.uf, total: 1 });
  }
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
          {municipioId ? 'Nenhum fornecedor atende essa cidade com esses filtros.' : 'Nenhum fornecedor encontrado com esses filtros.'}
        </Vazio>
      ) : (
        <>
          {pontos.length > 0 ? (
            <section aria-label="Mapa das cidades dos fornecedores" className="flex flex-col gap-2">
              <MapaCarregavel
                pontos={pontos}
                descricao={`Mapa com ${pontos.length} ${pontos.length === 1 ? 'cidade' : 'cidades'}: ${pontos.map((p) => p.rotulo).join('; ')}`}
              />
              <p className="text-xs text-combina-text-muted">O mapa é complementar: ele marca só o centro de cada cidade, nunca o endereço do fornecedor. As mesmas informações estão na lista abaixo.</p>
            </section>
          ) : null}
          <ul className="flex flex-col gap-3">
            {resposta.dados.map((fornecedor) => (
              <li key={fornecedor.id}>
                <Secao titulo={fornecedor.nomeComercial}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-combina-text-muted">
                      {fornecedor.bairro ? `${fornecedor.bairro} · ` : ''}{fornecedor.cidade}/{fornecedor.uf}
                    </span>
                    {fornecedor.distanciaKm !== null && fornecedor.distanciaKm !== undefined ? <Selo cor="terracota">a {km(fornecedor.distanciaKm)}</Selo> : null}
                    <Selo>atende até {fornecedor.raioAtendimentoKm} km</Selo>
                  </div>
                  <Reputacao notaMedia={fornecedor.notaMedia} totalAvaliacoes={fornecedor.totalAvaliacoes} cancelamentos={fornecedor.cancelamentosPeloFornecedor} />
                  <p className="line-clamp-3 text-sm">{fornecedor.descricao}</p>
                  {fornecedor.servicos.length > 0 ? (
                    <p className="text-sm text-combina-text-muted">
                      {fornecedor.servicos.map((s) => `${CATEGORIAS[s.categoria]}${s.precoBase ? ` (a partir de ${formatarBRL(s.precoBase)})` : ''}`).join(' · ')}
                    </p>
                  ) : null}
                  <Link href={`/organizador/marketplace/${fornecedor.id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>Ver detalhes e solicitar orçamento</Link>
                </Secao>
              </li>
            ))}
          </ul>
        </>
      )}
      <Paginacao
        base="/organizador/marketplace"
        pagina={resposta.pagina}
        totalPaginas={resposta.totalPaginas}
        params={{ categoria, busca, todas: todas ? '1' : undefined }}
      />
    </>
  );
}
