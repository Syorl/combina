import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { formatarData } from '@/lib/formatar';
import type { Pagina } from '@/types/dominio';
import { textoNota } from './componentes';
import type { AvaliacaoPublica, FornecedorVitrine } from './dados';

const linkPagina = 'inline-flex min-h-11 items-center rounded-full border-[1.5px] border-combina-border-focus px-4 text-sm font-bold text-combina-dark hover:border-combina-dark';

/** Estrelas desenhadas (cheias até a nota arredondada); o número ao lado é o que conta para leitor de tela. */
function Estrelas({ nota }: { nota: number }) {
  const cheias = Math.round(nota);
  return (
    <span aria-hidden="true" className="inline-flex gap-0.5 text-combina-primary">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill={i <= cheias ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
        </svg>
      ))}
    </span>
  );
}

/**
 * Comentários na loja pública (rota `/publico/fornecedores/:id/avaliacoes`): só avaliações reveladas e não ocultadas,
 * com o nome do autor abreviado pela API. A foto do autor não é usada aqui: iniciais bastam numa página aberta.
 */
export function ComentariosPublicos({ fornecedor: f, pagina, hrefPagina }: { fornecedor: FornecedorVitrine; pagina: Pagina<AvaliacaoPublica>; hrefPagina: (n: number) => string }) {
  return (
    <div className="flex flex-col gap-5">
      {f.notaMedia !== null ? (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-4xl font-extrabold tracking-[-0.8px] tabular-nums">{textoNota(f.notaMedia)}</span>
          <span className="text-sm text-combina-text-muted">
            de 5, em {f.totalAvaliacoes} {f.totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'} de quem contratou pelo Combina
          </span>
        </p>
      ) : null}

      <ul className="flex flex-col">
        {pagina.dados.map((a) => {
          const nota = Number(a.nota);
          const nome = a.organizador?.nomeAbreviado || a.autorNome;
          return (
            <li key={a.id} className="flex gap-3 border-t border-combina-border-light py-4 first:border-0 first:pt-0">
              <Avatar nome={nome} />
              <article className="flex min-w-0 flex-1 flex-col gap-1.5">
                <header className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <h3 className="text-[15px] font-extrabold">{nome}</h3>
                  <span className="inline-flex items-center gap-1.5 text-sm">
                    <Estrelas nota={nota} />
                    <span className="font-bold tabular-nums">{textoNota(nota)}<span className="sr-only"> de 5</span></span>
                  </span>
                  <time dateTime={a.criadoEm} className="text-xs text-combina-text-muted">{formatarData(a.criadoEm, false)}</time>
                </header>
                {a.comentario ? (
                  <p className="max-w-prose text-[15px] leading-[23px] text-combina-text-subtle">{a.comentario}</p>
                ) : (
                  <p className="text-sm text-combina-text-muted">Deu a nota sem comentar.</p>
                )}
                {a.resposta ? (
                  <div className="mt-1 max-w-prose rounded-2xl rounded-tl-md bg-combina-background px-4 py-3 text-sm">
                    <p className="font-bold">Resposta de {f.nomeComercial}</p>
                    <p className="text-combina-text-subtle">{a.resposta}</p>
                  </div>
                ) : null}
              </article>
            </li>
          );
        })}
      </ul>

      {pagina.totalPaginas > 1 ? (
        <nav aria-label="Mais avaliações" className="flex flex-wrap items-center gap-3 text-sm">
          {pagina.pagina > 1 ? <Link href={hrefPagina(pagina.pagina - 1)} className={linkPagina}>Mais recentes</Link> : null}
          <span className="text-combina-text-muted">Página {pagina.pagina} de {pagina.totalPaginas}</span>
          {pagina.pagina < pagina.totalPaginas ? <Link href={hrefPagina(pagina.pagina + 1)} className={linkPagina}>Mais antigas</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
