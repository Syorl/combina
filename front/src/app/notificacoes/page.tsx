import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Vazio, classeBotaoSecundario, lerPagina } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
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
            <button type="submit" className={classeBotaoSecundario}><Icone nome="check" tamanho={18} /> Marcar todas como lidas</button>
          </form>
        ) : undefined
      }
    >
      <nav aria-label="Filtro" className="flex gap-2 text-sm">
        {([['/notificacoes', 'Todas', !somenteNaoLidas], ['/notificacoes?naoLidas=1', 'Só não lidas', somenteNaoLidas]] as const).map(([href, rotulo, atual]) => (
          <Link key={href} href={href} aria-current={atual ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full border-[1.5px] px-4 font-bold transition-colors ${foco} ${atual ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`}>
            {rotulo}
          </Link>
        ))}
      </nav>

      {resposta.dados.length === 0 ? (
        <Vazio icone="sino">{somenteNaoLidas ? 'Nenhuma notificação não lida.' : 'Você ainda não tem notificações.'}</Vazio>
      ) : (
        <ListaAnimada className="flex flex-col gap-3">
          {resposta.dados.map((n, i) => (
            <ItemAnimado key={n.id} indice={i} className={`flex gap-3 rounded-[20px] bg-combina-surface p-4 shadow-card md:gap-4 ${n.lidaEm ? '' : 'ring-[1.5px] ring-combina-primary/40'}`}>
              <span aria-hidden="true" className={`relative flex size-11 shrink-0 items-center justify-center rounded-full ${n.lidaEm ? 'bg-combina-background text-combina-text-muted' : 'bg-combina-primary-light text-combina-primary-dark'}`}>
                <Icone nome="sino" tamanho={20} />
                {n.lidaEm ? null : <span className="absolute right-0 top-0 size-3 rounded-full border-2 border-combina-surface bg-combina-primary" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <form action={abrirNotificacao.bind(null, n.id, n.link)}>
                  <button type="submit" className={`sem-pilula text-left text-base leading-6 hover:underline ${n.lidaEm ? 'font-semibold text-combina-dark' : 'font-extrabold text-combina-dark'} ${foco}`}>
                    {n.titulo}
                    {n.lidaEm ? null : <span className="sr-only"> (nova)</span>}
                  </button>
                </form>
                <p className="text-sm leading-5 text-combina-text-subtle">{n.mensagem}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-combina-text-muted">
                  <time dateTime={n.criadoEm}>{formatarData(n.criadoEm)}</time>
                  {n.lidaEm ? null : (
                    <form action={marcarLida.bind(null, n.id)}>
                      <button type="submit" className={`sem-pilula inline-flex min-h-6 items-center font-bold underline underline-offset-2 ${foco}`}>Marcar como lida</button>
                    </form>
                  )}
                </div>
              </div>
            </ItemAnimado>
          ))}
        </ListaAnimada>
      )}
      <Paginacao base="/notificacoes" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ naoLidas: somenteNaoLidas ? '1' : undefined }} />
    </Pagina>
  );
}
