import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { abrirNotificacao, marcarLida, marcarTodasLidas } from '@/features/notificacoes/actions';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Notificacao, Pagina as PaginaApi } from '@/types/dominio';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export default async function Notificacoes({ searchParams }: { searchParams: Promise<{ pagina?: string; naoLidas?: string }> }) {
  const f = await searchParams;
  const somenteNaoLidas = f.naoLidas === '1';
  const pagina = lerPagina(f.pagina);
  const resposta = await buscar<PaginaApi<Notificacao>>('/notificacoes', {
    query: { pagina, porPagina: 10, naoLidas: somenteNaoLidas ? 'true' : undefined },
  });
  const temNaoLida = resposta.dados.some((n) => !n.lidaEm);

  return (
    <Pagina
      titulo="Notificações"
      acoes={
        temNaoLida ? (
          <form action={marcarTodasLidas}>
            <button type="submit" className={`rounded-md border border-slate-500 px-4 py-2 font-medium ${foco}`}>Marcar todas como lidas</button>
          </form>
        ) : undefined
      }
    >
      <nav aria-label="Filtro" className="flex gap-3 text-sm">
        <Link href="/notificacoes" aria-current={!somenteNaoLidas ? 'page' : undefined} className={`${classeLink} ${!somenteNaoLidas ? 'font-semibold' : ''}`}>Todas</Link>
        <Link href="/notificacoes?naoLidas=1" aria-current={somenteNaoLidas ? 'page' : undefined} className={`${classeLink} ${somenteNaoLidas ? 'font-semibold' : ''}`}>Só não lidas</Link>
      </nav>

      {resposta.dados.length === 0 ? (
        <Vazio>{somenteNaoLidas ? 'Nenhuma notificação não lida.' : 'Você ainda não tem notificações.'}</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((n) => (
            <li key={n.id} className={`flex flex-col gap-2 rounded-lg border p-4 ${n.lidaEm ? 'border-slate-300 bg-white' : 'border-indigo-300 bg-indigo-50'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <form action={abrirNotificacao.bind(null, n.id, n.link)}>
                  <button type="submit" className={`text-left font-medium text-indigo-800 underline ${foco}`}>{n.titulo}</button>
                </form>
                {n.lidaEm ? null : <Selo cor="azul">Nova</Selo>}
              </div>
              <p className="text-sm">{n.mensagem}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
                <span>{formatarData(n.criadoEm)}</span>
                {n.lidaEm ? null : (
                  <form action={marcarLida.bind(null, n.id)}>
                    <button type="submit" className={`underline ${foco}`}>Marcar como lida</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/notificacoes" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ naoLidas: somenteNaoLidas ? '1' : undefined }} />
    </Pagina>
  );
}
