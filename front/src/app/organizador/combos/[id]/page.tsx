import type { Metadata } from 'next';
import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, Vazio, classeBotao } from '@/components/ui/blocos';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { SeloCombo } from '@/features/combos/cartao-combo';
import { FormPedirCombo } from '@/features/combos/form-pedir-combo';
import { chamarApi } from '@/lib/api';
import { CATEGORIAS, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Combo, Evento, FotoSalva, Pagina as PaginaApi } from '@/types/dominio';

export const metadata: Metadata = { title: 'Combo' };

export default async function PaginaCombo({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const [combo, eventos, salvasR] = await Promise.all([
    buscar<Combo>(`/combos/${id}`),
    buscar<PaginaApi<Evento>>('/eventos', { query: { porPagina: 50 } }),
    chamarApi<FotoSalva[]>('/moodboard/salvas'),
  ]);
  const ativos = eventos.dados.filter((e) => e.status === 'ATIVO' && (!e.data || new Date(e.data) > new Date()));
  const moodboards = (salvasR.dados ?? []).reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.eventoId]: (acc[x.eventoId] ?? 0) + 1 }), {});
  const economia = combo.totalBase && combo.totalComDesconto ? (Number(combo.totalBase) - Number(combo.totalComDesconto)).toFixed(2) : null;

  return (
    <Pagina titulo={combo.nome} tituloOculto>
      <section className="relative -mx-4 overflow-hidden md:mx-0 md:rounded-[32px]">
        <div className="relative h-56 md:h-80">
          {combo.capaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- rota própria da API
            <img src={combo.capaUrl} alt="" className="capa-paralaxe size-full object-cover" />
          ) : (
            <div aria-hidden="true" className="combo-capa size-full" />
          )}
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 text-white md:p-8">
            <span className="flex items-center gap-2">
              <SeloCombo sobreFoto />
              <span className="rounded-full bg-combina-primary px-2.5 py-1 text-xs font-bold text-combina-on-primary">−{combo.descontoPercentual}% no combo</span>
            </span>
            <p aria-hidden="true" className="font-display text-[30px] font-bold leading-9 tracking-[-0.8px] text-white md:text-[44px] md:leading-[48px]">{combo.nome}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <p className="max-w-[62ch] text-[17px] leading-[27px] text-combina-text-subtle">{combo.descricao}</p>

          {/* As lojas do combo encaixadas: cada peça é uma loja com o que ela entrega. */}
          <ol className="flex flex-col gap-0" aria-label="O que vem no combo">
            {combo.participantes.map((p, i) => (
              <li key={p.fornecedor.id} className="relative">
                {i > 0 ? (
                  <span aria-hidden="true" className="relative z-10 mx-auto -my-3 grid size-8 place-items-center rounded-full bg-combina-primary text-lg font-bold text-combina-on-primary shadow-marca">
                    +
                  </span>
                ) : null}
                <Link href={`/organizador/marketplace/${p.fornecedor.id}`} className="comprime flex items-center gap-4 rounded-[24px] bg-combina-surface p-4 shadow-card hover:shadow-hover">
                  <LogoFornecedor logoUrl={p.fornecedor.logoUrl} tamanho="size-16" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-bold text-combina-primary-dark">{p.item?.categoria ? (CATEGORIAS[p.item.categoria as keyof typeof CATEGORIAS] ?? '') : p.item?.tipo === 'PACOTE' ? 'Pacote' : 'Serviço'}</span>
                    <span className="truncate text-[17px] font-bold">{p.item?.titulo ?? 'Serviço'}</span>
                    <span className="truncate text-sm text-combina-text-muted">
                      {p.fornecedor.nomeComercial} · {p.fornecedor.cidade}/{p.fornecedor.uf}
                    </span>
                  </span>
                  {p.item?.preco ? <span className="shrink-0 text-sm font-bold tabular-nums">{formatarBRL(p.item.preco)}</span> : null}
                </Link>
              </li>
            ))}
          </ol>

          {combo.totalComDesconto ? (
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-[24px] bg-combina-dark p-5 text-white">
              <div>
                <p className="text-sm text-white/75">Total do combo, a partir de</p>
                <p className="flex items-baseline gap-2">
                  <s className="text-white/60">{formatarBRL(combo.totalBase)}</s>
                  <strong className="text-3xl font-bold tabular-nums">{formatarBRL(combo.totalComDesconto)}</strong>
                </p>
              </div>
              {economia ? <p className="rounded-full bg-combina-primary px-3 py-1.5 text-sm font-bold text-combina-on-primary">Você economiza {formatarBRL(economia)}</p> : null}
            </div>
          ) : null}
          <p className="text-xs text-combina-text-muted">O valor final vem na proposta de cada loja. Sem pagamento agora: só o registro do pedido.</p>
        </div>

        <aside className="lg:sticky lg:top-24">
          <Secao titulo="Pedir orçamento do combo" tom="destaque">
            {ativos.length === 0 ? (
              <Vazio icone="calendario" acao={<Link href="/organizador/eventos/novo" className={classeBotao}>Criar evento</Link>}>
                Para pedir orçamento, crie um evento com data futura.
              </Vazio>
            ) : (
              <FormPedirCombo comboId={combo.id} eventos={ativos.map((e) => [e.id, e.data ? `${e.nome} (${formatarData(e.data, false)})` : e.nome])} moodboards={moodboards} lojas={combo.participantes.map((p) => p.fornecedor.nomeComercial)} />
            )}
          </Secao>
        </aside>
      </div>
    </Pagina>
  );
}
