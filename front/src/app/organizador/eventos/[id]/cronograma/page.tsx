import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { criarItem, excluirItem } from '@/features/agenda/actions';
import { FormItem } from '@/features/agenda/formularios';
import { AbasEvento, BotaoSairDaEquipe, contextoEvento } from '@/features/eventos/contexto';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { ItemCronograma } from '@/types/dominio';

const hora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export default async function Cronograma({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const itens = await buscar<ItemCronograma[]>(`/eventos/${evento.id}/cronograma`);
  const ativo = evento.status === 'ATIVO';

  return (
    <Pagina titulo={`Cronograma: ${evento.nome}`}>
      <AbasEvento evento={evento} atual="cronograma" />
      <BotaoSairDaEquipe evento={evento} />
      <Secao titulo="Programação">
        {itens.length === 0 ? (
          <Vazio icone="lista">Nenhum item no cronograma. As contratações ativas aparecem aqui automaticamente.</Vazio>
        ) : (
          <ol className="flex flex-col gap-3">
            {itens.map((i) => {
              const automatico = i.origem === 'CONTRATACAO';
              return (
                <li key={`${i.origem}-${i.id}`} className="flex flex-col gap-1 border-b border-combina-border-light pb-3 last:border-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      <span className="text-combina-text-muted">{formatarData(i.inicio, false)} {hora(i.inicio)}{i.fim ? ` – ${hora(i.fim)}` : ''}</span>{' '}
                      · {i.atividade}
                    </p>
                    {automatico ? <Selo cor="azul">Contratação (somente leitura)</Selo> : null}
                  </div>
                  {i.local ? <p className="text-sm text-combina-text-muted">Local: {i.local}</p> : null}
                  {i.observacao ? <p className="text-sm">{i.observacao}</p> : null}
                  {!automatico && ativo ? (
                    <div className="flex flex-wrap items-start gap-3">
                      <Link href={`/organizador/eventos/${evento.id}/cronograma/${i.id}`} className={`${classeLink} py-2`}>Editar</Link>
                      <AcaoConfirmada acao={excluirItem.bind(null, evento.id, i.id)} rotulo="Excluir" perigo confirmacao="Excluir este item do cronograma?" />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </Secao>

      {ativo ? (
        <Secao titulo="Novo item">
          <FormItem acao={criarItem.bind(null, evento.id)} enviar="Adicionar ao cronograma" />
        </Secao>
      ) : null}
    </Pagina>
  );
}
