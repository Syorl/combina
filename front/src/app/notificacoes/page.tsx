import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { abrirNotificacao, marcarLida, marcarTodasLidas } from '@/features/notificacoes/actions';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Notificacao, Pagina as PaginaApi } from '@/types/dominio';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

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
            <button type="submit" className={`rounded-xl border-[1.5px] border-combina-border-focus bg-white px-5 py-2 font-bold ${foco}`}>Marcar todas como lidas</button>
          </form>
        ) : undefined
      }
    >
      <nav aria-label="Filtro" className="flex gap-3 text-sm">
        <Link href="/notificacoes" aria-current={!somenteNaoLidas ? 'page' : undefined} className={`${classeLink} inline-flex min-h-11 items-center ${!somenteNaoLidas ? 'font-extrabold' : ''}`}>Todas</Link>
        <Link href="/notificacoes?naoLidas=1" aria-current={somenteNaoLidas ? 'page' : undefined} className={`${classeLink} inline-flex min-h-11 items-center ${somenteNaoLidas ? 'font-extrabold' : ''}`}>Só não lidas</Link>
      </nav>

      {resposta.dados.length === 0 ? (
        <Vazio icone="sino">{somenteNaoLidas ? 'Nenhuma notificação não lida.' : 'Você ainda não tem notificações.'}</Vazio>
      ) : (
        <ListaAnimada className="flex flex-col gap-3">
          {resposta.dados.map((n, i) => (
            <ItemAnimado key={n.id} indice={i} className={`flex flex-col gap-2 rounded-2xl border p-4 transition-colors ${n.lidaEm ? 'border-combina-border-base bg-combina-surface' : 'border-combina-primary bg-combina-primary-light'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <form action={abrirNotificacao.bind(null, n.id, n.link)}>
                  <button type="submit" className={`text-left font-medium text-combina-primary-dark underline ${foco}`}>{n.titulo}</button>
                </form>
                {n.lidaEm ? null : <Selo cor="azul">Nova</Selo>}
              </div>
              <p className="text-sm">{n.mensagem}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-combina-text-muted">
                <span>{formatarData(n.criadoEm)}</span>
                {n.lidaEm ? null : (
                  <form action={marcarLida.bind(null, n.id)}>
                    <button type="submit" className={`underline ${foco}`}>Marcar como lida</button>
                  </form>
                )}
              </div>
            </ItemAnimado>
          ))}
        </ListaAnimada>
      )}
      <Paginacao base="/notificacoes" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ naoLidas: somenteNaoLidas ? '1' : undefined }} />
    </Pagina>
  );
}
