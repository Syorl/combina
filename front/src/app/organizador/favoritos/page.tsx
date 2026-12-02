import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink, lerPagina } from '@/components/ui/blocos';
import { SeloNota } from '@/components/ui/selo-nota';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { ItemOtimista } from '@/components/ui/desfazer';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { Selecao } from '@/components/ui/selecao';
import { CoracaoFavorito } from '@/features/favoritos/coracao';
import { CATEGORIAS, ehUuid, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Evento, ItemFavorito, Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Favoritos' };

export default async function Favoritos({ searchParams }: { searchParams: Promise<{ pagina?: string; eventoId?: string }> }) {
  const f = await searchParams;
  const pagina = lerPagina(f.pagina);
  const eventoId = f.eventoId && ehUuid(f.eventoId) ? f.eventoId : undefined;
  const [eventos, favoritos] = await Promise.all([
    buscar<PaginaApi<Evento>>('/eventos', { query: { porPagina: 50 } }),
    buscar<PaginaApi<ItemFavorito>>('/favoritos', { query: { pagina, porPagina: 12, eventoId } }),
  ]);

  return (
    <Pagina titulo="Favoritos">
      <form method="get" role="search" className="flex flex-wrap items-end gap-3 rounded-2xl bg-combina-surface p-4 shadow-card">
        <div className="min-w-56 flex-1">
          <Selecao
            id="eventoId"
            name="eventoId"
            rotulo="Filtrar por evento"
            vazio="Todos os favoritos"
            opcoes={eventos.dados.map((e) => [e.id, `${e.nome} (${formatarData(e.data, false)})`, 'calendario'])}
            defaultValue={eventoId ?? ''}
          />
        </div>
        <button type="submit" className={classeBotaoSecundario}>Filtrar</button>
      </form>

      {favoritos.dados.length === 0 ? (
        <Vazio icone="estrela" acao={<Link href="/organizador/marketplace" className={classeBotao}>Buscar fornecedores</Link>}>
          {eventoId ? 'Nenhum favorito para este evento.' : 'Você ainda não favoritou ninguém. Toque no coração de um fornecedor para guardá-lo aqui.'}
        </Vazio>
      ) : (
        <ListaAnimada className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {favoritos.dados.map((item, i) => {
            const fo = item.fornecedor;
            return (
              <ItemAnimado key={item.id} indice={i} className="flex flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
                <ItemOtimista>
                <div className="relative flex aspect-[4/3] items-center justify-center bg-combina-primary-light">
                  {fo.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- rota própria já otimizada pela API
                    <img src={fo.fotoUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                  ) : (
                    <IlustracaoCategoria categoria={fo.categoria ?? 'OUTROS'} className="size-20" />
                  )}
                  <div className="absolute right-3 top-3">
                    <CoracaoFavorito fornecedorId={fo.id} nome={fo.nomeComercial} inicial sobreFoto />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 p-4">
                  <h2 className="font-display text-lg font-bold">
                    <Link href={`/organizador/marketplace/${fo.id}`} className="hover:underline">{fo.nomeComercial}</Link>
                  </h2>
                  <p className="text-sm text-combina-text-muted">
                    {fo.bairro ? `${fo.bairro} · ` : ''}{fo.cidade}/{fo.uf}{fo.categoria ? ` · ${CATEGORIAS[fo.categoria]}` : ''}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <SeloNota nota={fo.notaMedia} total={fo.totalAvaliacoes} rotuloSemNota="Sem avaliações" />
                    {fo.precoMinimo !== null ? <span className="text-combina-text-muted">a partir de {formatarBRL(fo.precoMinimo.toFixed(2))}</span> : null}
                    {fo.disponivelHoje ? <Selo cor="verde">disponível hoje</Selo> : null}
                  </p>
                  {item.evento ? <p className="text-xs text-combina-text-muted">Guardado para {item.evento.nome}</p> : null}
                  <Link href={`/organizador/marketplace/${fo.id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>Ver loja e pedir orçamento</Link>
                </div>
              </ItemOtimista>
              </ItemAnimado>
            );
          })}
        </ListaAnimada>
      )}
      <Paginacao base="/organizador/favoritos" pagina={favoritos.pagina} totalPaginas={favoritos.totalPaginas} params={{ eventoId }} />
    </Pagina>
  );
}
