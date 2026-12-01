import Link from 'next/link';
import { Suspense, ViewTransition } from 'react';
import { Pagina } from '@/components/layout/pagina';
import { Carregando, ItemLista, Paginacao, Selo, Vazio, classeBotao, classeBotaoSecundario, lerPagina } from '@/components/ui/blocos';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Evento, Pagina as PaginaApi } from '@/types/dominio';

export default async function Eventos({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  return (
    <Pagina titulo="Meus eventos" descricao="Cada evento reúne fornecedores, propostas, orçamento e tarefas num só lugar." acoes={<Link href="/organizador/eventos/novo" className={classeBotao}>Novo evento</Link>}>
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
        <Vazio
          icone="calendario"
          acao={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link href="/organizador/eventos/novo" className={classeBotao}>Criar o primeiro evento</Link>
              <Link href="/organizador/eventos/exemplo" className={classeBotaoSecundario}>Explorar com um evento de exemplo</Link>
            </div>
          }
        >
          Você ainda não tem eventos. Crie o primeiro para pedir orçamentos a fornecedores ou explore um evento pronto.
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((e, i) => (
            <ViewTransition key={e.id} name={`evento-${e.id}`} share="morph" default="none">
            <ItemLista
              href={`/organizador/eventos/${e.id}`}
              indice={i}
              data={e.data}
              titulo={e.nome}
              detalhe={`${formatarData(e.data)}, ${e.bairro ? `${e.bairro}, ` : ''}${e.cidade}/${e.uf}${e.convidadosEstimados ? `, ${e.convidadosEstimados} convidados` : ''}`}
              status={<Selo cor={e.status === 'ATIVO' ? 'verde' : 'cinza'}>{e.status === 'ATIVO' ? 'Ativo' : 'Cancelado'}</Selo>}
            />
            </ViewTransition>
          ))}
        </ul>
      )}
      <Paginacao base="/organizador/eventos" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </>
  );
}
