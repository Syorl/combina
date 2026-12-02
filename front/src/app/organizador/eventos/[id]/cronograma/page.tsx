import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { criarItem, excluirItem } from '@/features/agenda/actions';
import { FormItem } from '@/features/agenda/formularios';
import { AbasEvento, BotaoSairDaEquipe, contextoEvento } from '@/features/eventos/contexto';
import { buscar } from '@/lib/servidor';
import type { ItemCronograma } from '@/types/dominio';

const FUSO = 'America/Sao_Paulo';
const hora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const chaveDia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date(iso));
const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));

/** Cronograma como linha do tempo, agrupada por dia: a hora em destaque, um ponto na linha e o cartão da atividade. */
export default async function Cronograma({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const itens = await buscar<ItemCronograma[]>(`/eventos/${evento.id}/cronograma`);
  const ativo = evento.status === 'ATIVO';
  const dias = new Map<string, ItemCronograma[]>();
  for (const i of [...itens].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    const k = chaveDia(i.inicio);
    dias.set(k, [...(dias.get(k) ?? []), i]);
  }

  return (
    <Pagina titulo={`Cronograma: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Cronograma' }} descricao="A programação do evento, hora a hora. As contratações ativas entram sozinhas.">
      <AbasEvento evento={evento} atual="cronograma" />
      <BotaoSairDaEquipe evento={evento} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <Secao titulo="Programação">
          {itens.length === 0 ? (
            <Vazio icone="lista">Nenhum item no cronograma. Adicione a chegada dos convidados, a cerimônia, o jantar... As contratações ativas aparecem aqui sozinhas.</Vazio>
          ) : (
            <div className="flex flex-col gap-6">
              {[...dias.entries()].map(([k, doDia]) => (
                <section key={k} aria-label={dia(doDia[0].inicio)} className="flex flex-col gap-3">
                  <h3 className="font-display text-sm font-bold text-combina-primary-dark first-letter:uppercase">{dia(doDia[0].inicio)}</h3>
                  <ol className="relative flex flex-col gap-3 before:absolute before:bottom-2 before:left-[67px] before:top-2 before:w-0.5 before:bg-combina-border-base before:content-['']">
                    {doDia.map((i) => {
                      const automatico = i.origem === 'CONTRATACAO';
                      return (
                        <li key={`${i.origem}-${i.id}`} className="relative grid grid-cols-[56px_24px_minmax(0,1fr)] items-start gap-0">
                          <span className="pt-3 text-right text-[15px] font-bold tabular-nums">{hora(i.inicio)}</span>
                          <span aria-hidden="true" className="flex justify-center pt-[18px]">
                            <span className={`relative z-[1] size-3 rounded-full ring-4 ring-combina-surface ${automatico ? 'bg-combina-info-text' : 'bg-combina-primary'}`} />
                          </span>
                          <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-combina-background p-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-bold leading-6">{i.atividade}</p>
                              {automatico ? <Selo cor="azul">Contratação</Selo> : null}
                            </div>
                            <p className="text-sm text-combina-text-muted">
                              {hora(i.inicio)}{i.fim ? ` até ${hora(i.fim)}` : ''}
                              {i.local ? <><span aria-hidden="true"> · </span><Icone nome="pino" tamanho={12} className="inline align-[-1px]" /> {i.local}</> : null}
                            </p>
                            {i.observacao ? <p className="text-sm leading-5 text-combina-text-subtle">{i.observacao}</p> : null}
                            {automatico ? <p className="text-xs text-combina-text-muted">Vem da contratação: muda junto com ela.</p> : null}
                            {!automatico && ativo ? (
                              <div className="flex flex-wrap items-center gap-3 text-sm">
                                <Link href={`/organizador/eventos/${evento.id}/cronograma/${i.id}`} className={`${classeLink} inline-flex min-h-11 min-w-11 items-center justify-center px-1.5`}>Editar</Link>
                                <AcaoConfirmada acao={excluirItem.bind(null, evento.id, i.id)} rotulo="Excluir" perigo confirmacao={`Excluir "${i.atividade}" do cronograma?`} />
                              </div>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </Secao>

        {ativo ? (
          <Secao titulo="Novo item" tom="destaque">
            <FormItem acao={criarItem.bind(null, evento.id)} enviar="Adicionar ao cronograma" />
          </Secao>
        ) : null}
      </div>
    </Pagina>
  );
}
