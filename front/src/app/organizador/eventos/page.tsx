import Link from 'next/link';
import { Suspense, ViewTransition } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, Paginacao, Selo, Vazio, classeBotao, classeLink, lerPagina } from '@/components/ui/blocos';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Evento, Pagina as PaginaApi } from '@/types/dominio';

export default async function Eventos({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  return (
    <Pagina titulo="Meus eventos" acoes={<Link href="/organizador/eventos/novo" className={classeBotao}>Novo evento</Link>}>
      <Suspense fallback={<Carregando />}>
        <ListaEventos pagina={pagina} />
      </Suspense>
    </Pagina>
  );
}

async function ListaEventos({ pagina }: { pagina: number }) {
  const resposta = await buscar<PaginaApi<Evento>>('/eventos', { query: { pagina, porPagina: 10 } });
  return (
    <>
      {resposta.dados.length === 0 ? (
        <Vazio icone="calendario">Você ainda não tem eventos. Crie o primeiro para pedir orçamentos a fornecedores.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((e, i) => (
            <ViewTransition key={e.id} name={`evento-${e.id}`} share="morph" default="none">
            <li className="anim-entrar flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-card transition-shadow hover:shadow-marca" style={{ ['--i' as string]: i }}>
              <div>
                <Link href={`/organizador/eventos/${e.id}`} className={`${classeLink} font-medium`}>{e.nome}</Link>
                <p className="text-sm text-combina-text-muted">{formatarData(e.data)} · {e.cidade}/{e.uf}</p>
              </div>
              <Selo cor={e.status === 'ATIVO' ? 'verde' : 'cinza'}>{e.status === 'ATIVO' ? 'Ativo' : 'Cancelado'}</Selo>
            </li>
            </ViewTransition>
          ))}
        </ul>
      )}
      <Paginacao base="/organizador/eventos" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </>
  );
}
