import { Ingresso } from '@/components/ui/ingresso';
import { SeloNota } from '@/components/ui/selo-nota';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio } from '@/components/ui/blocos';
import { Conversa } from '@/features/chat/conversa';
import { FormProposta } from '@/features/fornecedores/formularios';
import { enviarProposta, recusarSolicitacao } from '@/features/solicitacoes/actions';
import { STATUS_PROPOSTA, STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { Mural } from '@/features/moodboard/mural';
import { SeloCombo } from '@/features/combos/cartao-combo';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Moodboard, Solicitacao } from '@/types/dominio';

export default async function DetalheSolicitacaoRecebida({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const s = await buscar<Solicitacao>(`/solicitacoes/${id}`);
  const emAberto = s.status === 'PENDENTE' || s.status === 'RESPONDIDA';
  // Moodboard anexado pelo organizador: só para leitura (a API confere que a solicitação é deste fornecedor).
  const moodboard = s.moodboardAnexado ? await chamarApi<Moodboard>(`/solicitacoes/${id}/moodboard`) : null;

  return (
    <Pagina
      titulo={s.evento.nome}
      descricao={`Pedido de ${s.evento.organizador?.nome ?? 'um organizador'} para ${formatarData(s.evento.data)}, em ${s.evento.cidade}/${s.evento.uf}${s.evento.convidadosEstimados ? `, ${s.evento.convidadosEstimados} convidados` : ''}.`}
      acoes={<Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5 md:gap-6">
      <Ingresso
        data={s.evento.data}
        titulo={s.evento.nome}
        detalhe={`${s.evento.organizador?.nome ?? 'Organizador'}, ${s.evento.cidade}/${s.evento.uf}${s.evento.convidadosEstimados ? `, ${s.evento.convidadosEstimados} convidados` : ''}`}
        status={<SeloNota nota={s.evento.organizador?.notaMedia} total={s.evento.organizador?.totalAvaliacoes} variante="compacto" />}
      />
      {s.combo ? (
        <section className="flex flex-wrap items-center gap-3 rounded-[18px] bg-combina-primary-light p-4 text-combina-primary-dark md:p-5">
          <SeloCombo />
          <p className="min-w-0 flex-1 text-sm">
            Pedido do combo <strong>{s.combo.nome}</strong>. O cliente pediu a todas as lojas do combo de uma vez; mande a sua proposta já com <strong>{s.combo.descontoPercentual}% de desconto</strong>.
          </p>
        </section>
      ) : null}
      <Secao titulo="O pedido">
        <blockquote className="rounded-[12px] border-l-4 border-combina-primary bg-combina-background px-4 py-3 text-[15px] leading-[23px] text-combina-text-subtle">
          {s.mensagem}
        </blockquote>
        <Dados
          itens={[
            [
              'Organizador',
              <span key="org" className="inline-flex flex-wrap items-center gap-2">
                <span>{s.evento.organizador?.nome ?? '—'}</span>
                <SeloNota
                  media={s.evento.organizador?.notaMedia}
                  total={s.evento.organizador?.totalAvaliacoes}
                  novoNoCombina={s.evento.organizador?.novoNoCombina}
                  modo="padrao"
                  testId="selo-nota-cliente-detalhe"
                />
              </span>,
            ],
            ['Data do evento', formatarData(s.evento.data)],
            ['Local', `${s.evento.cidade}/${s.evento.uf}`],
            ['Convidados', s.evento.convidadosEstimados?.toString() ?? '—'],
            ['Serviço', s.servico?.titulo ?? '—'],
            ...(s.motivoRecusa ? ([['Motivo da recusa', s.motivoRecusa]] as Array<[string, string]>) : []),
          ]}
        />
        {emAberto ? (
          <AcaoConfirmada
            acao={recusarSolicitacao.bind(null, id)}
            rotulo="Recusar pedido de orçamento"
            perigo
            confirmacao="Recusar este pedido de orçamento? O organizador será informado."
            campoMotivo={{ nome: 'motivo', rotulo: 'Motivo (opcional)' }}
          />
        ) : null}
      </Secao>
      {moodboard?.ok && moodboard.dados ? (
        <Secao titulo="Moodboard do cliente" descricao="As referências que o organizador juntou para o evento. Só para leitura.">
          <Mural inicial={moodboard.dados} />
        </Secao>
      ) : null}
      <Conversa solicitacaoId={id} papel="FORNECEDOR" />
      </div>

      <div className="flex min-w-0 flex-col gap-5 md:gap-6 lg:sticky lg:top-6">
      {emAberto ? (
        <Secao
          titulo={s.propostas.some((p) => p.status === 'ENVIADA') ? 'Enviar nova proposta' : 'Enviar proposta'}
          descricao={s.propostas.some((p) => p.status === 'ENVIADA') ? 'Substitui a proposta anterior, que deixa de valer.' : 'Valor, sinal e o que está incluso. O organizador compara lado a lado.'}
          tom="destaque"
        >
          <FormProposta acao={enviarProposta.bind(null, id)} />
        </Secao>
      ) : null}

      {s.propostas.length > 0 ? (
      <Secao titulo="Propostas enviadas">
        {(
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {s.propostas.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-lg font-semibold tabular-nums">{formatarBRL(p.valor)}</p>
                  <Selo cor={p.status === 'ENVIADA' ? 'amarelo' : p.status === 'ACEITA' ? 'verde' : 'cinza'}>{STATUS_PROPOSTA[p.status]}</Selo>
                </div>
                {p.descontoComboPercentual ? <p className="text-xs font-bold text-combina-primary-dark">Com {p.descontoComboPercentual}% de desconto do combo</p> : null}
                <p className="text-sm">{p.descricao}</p>
                <p className="text-sm">Sinal de {p.percentualSinal}%: <strong>{formatarBRL(p.valorSinal)}</strong> · Saldo: <strong>{formatarBRL(p.saldoRestante)}</strong></p>
                <p className="text-sm text-combina-text-muted">Válida até {formatarData(p.validaAte, false)}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      ) : !emAberto ? (
        <Secao titulo="Propostas enviadas">
          <Vazio icone="documento">Nenhuma proposta foi enviada para este pedido.</Vazio>
        </Secao>
      ) : null}
      </div>
      </div>
    </Pagina>
  );
}
