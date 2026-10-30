import Link from 'next/link';
import { Suspense } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, Paginacao, Reputacao, Secao, Vazio, classeBotao, classeLink, lerPagina } from '@/components/ui/blocos';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { FornecedorPublico, Pagina as PaginaApi } from '@/types/dominio';

interface Filtros {
  pagina?: string;
  categoria?: string;
  uf?: string;
  cidade?: string;
  busca?: string;
}

const campo = 'rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

export default async function Marketplace({ searchParams }: { searchParams: Promise<Filtros> }) {
  const f = await searchParams;
  const categoria = f.categoria && f.categoria in CATEGORIAS ? f.categoria : undefined;
  const uf = f.uf && /^[A-Za-z]{2}$/.test(f.uf) ? f.uf.toUpperCase() : undefined;
  const cidade = f.cidade?.slice(0, 100);
  const busca = f.busca?.slice(0, 120);
  const pagina = lerPagina(f.pagina);
  return (
    <Pagina titulo="Fornecedores">
      <form method="get" className="grid grid-cols-1 gap-3 rounded-2xl border border-combina-border-base bg-white p-4 sm:grid-cols-2" role="search">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor="busca" className="text-sm font-semibold">Buscar por nome</label>
          <input id="busca" name="busca" defaultValue={busca} maxLength={120} className={campo} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="categoria" className="text-sm font-semibold">Categoria</label>
          <select id="categoria" name="categoria" defaultValue={categoria ?? ''} className={campo}>
            <option value="">Todas</option>
            {Object.entries(CATEGORIAS).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>{rotulo}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-[5rem_1fr] gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="uf" className="text-sm font-semibold">UF</label>
            <input id="uf" name="uf" defaultValue={uf} maxLength={2} className={campo} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="cidade" className="text-sm font-semibold">Cidade</label>
            <input id="cidade" name="cidade" defaultValue={cidade} maxLength={100} className={campo} />
          </div>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className={classeBotao}>Filtrar</button>
        </div>
      </form>

      <Suspense fallback={<Carregando />} key={`${pagina}-${categoria}-${uf}-${cidade}-${busca}`}>
        <ListaFornecedores pagina={pagina} categoria={categoria} uf={uf} cidade={cidade} busca={busca} />
      </Suspense>
    </Pagina>
  );
}

async function ListaFornecedores(params: { pagina: number; categoria?: string; uf?: string; cidade?: string; busca?: string }) {
  const { pagina, categoria, uf, cidade, busca } = params;
  const resposta = await buscar<PaginaApi<FornecedorPublico>>('/fornecedores', {
    query: { pagina, porPagina: 10, categoria, uf, cidade, busca },
  });
  return (
    <>
      {resposta.dados.length === 0 ? (
        <Vazio>Nenhum fornecedor encontrado com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((fornecedor) => (
            <li key={fornecedor.id}>
              <Secao titulo={fornecedor.nomeComercial}>
                <p className="text-sm text-combina-text-muted">{fornecedor.cidade}/{fornecedor.uf}</p>
                <Reputacao
                  notaMedia={fornecedor.notaMedia}
                  totalAvaliacoes={fornecedor.totalAvaliacoes}
                  cancelamentos={fornecedor.cancelamentosPeloFornecedor}
                />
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
      )}
      <Paginacao
        base="/organizador/marketplace"
        pagina={resposta.pagina}
        totalPaginas={resposta.totalPaginas}
        params={{ categoria, uf, cidade, busca }}
      />
    </>
  );
}
