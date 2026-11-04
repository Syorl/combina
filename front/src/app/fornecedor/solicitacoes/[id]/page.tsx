import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Reputacao, Secao, Selo, Vazio } from '@/components/ui/blocos';
import { Conversa } from '@/features/chat/conversa';
import { FormProposta } from '@/features/fornecedores/formularios';
import { enviarProposta, recusarSolicitacao } from '@/features/solicitacoes/actions';
import { STATUS_PROPOSTA, STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Solicitacao } from '@/types/dominio';

export default async function DetalheSolicitacaoRecebida({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const s = await buscar<Solicitacao>(`/solicitacoes/${id}`);
  const emAberto = s.status === 'PENDENTE' || s.status === 'RESPONDIDA';

  return (
    <Pagina titulo={`Solicitação: ${s.evento.nome}`}>
      <Secao titulo="Pedido">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor="azul">{STATUS_SOLICITACAO[s.status]}</Selo>],
            ['Organizador', s.evento.organizador?.nome ?? '—'],
            ['Reputação do organizador', <Reputacao key="r" notaMedia={s.evento.organizador?.notaMedia} totalAvaliacoes={s.evento.organizador?.totalAvaliacoes} />],
            ['Evento', `${s.evento.nome} · ${formatarData(s.evento.data)}`],
            ['Local', `${s.evento.cidade}/${s.evento.uf}`],
            ['Convidados', s.evento.convidadosEstimados?.toString() ?? '—'],
            ['Serviço', s.servico?.titulo ?? '—'],
            ['Mensagem', s.mensagem],
            ...(s.motivoRecusa ? ([['Motivo da recusa', s.motivoRecusa]] as Array<[string, string]>) : []),
          ]}
        />
        {emAberto ? (
          <AcaoConfirmada
            acao={recusarSolicitacao.bind(null, id)}
            rotulo="Recusar solicitação"
            perigo
            confirmacao="Recusar esta solicitação? O organizador será informado."
            campoMotivo={{ nome: 'motivo', rotulo: 'Motivo (opcional)' }}
          />
        ) : null}
      </Secao>

      <Secao titulo="Minhas propostas">
        {s.propostas.length === 0 ? (
          <Vazio icone="documento">Você ainda não enviou proposta.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {s.propostas.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 rounded-xl border border-combina-border-base p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{formatarBRL(p.valor)}</p>
                  <Selo cor={p.status === 'ENVIADA' ? 'amarelo' : p.status === 'ACEITA' ? 'verde' : 'cinza'}>{STATUS_PROPOSTA[p.status]}</Selo>
                </div>
                <p className="text-sm">{p.descricao}</p>
                <p className="text-sm">Sinal de {p.percentualSinal}%: <strong>{formatarBRL(p.valorSinal)}</strong> · Saldo: <strong>{formatarBRL(p.saldoRestante)}</strong></p>
                <p className="text-sm text-combina-text-muted">Válida até {formatarData(p.validaAte, false)}</p>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {emAberto ? (
        <Secao titulo={s.propostas.some((p) => p.status === 'ENVIADA') ? 'Enviar nova proposta (substitui a anterior)' : 'Enviar proposta'}>
          <FormProposta acao={enviarProposta.bind(null, id)} />
        </Secao>
      ) : null}

      <Conversa solicitacaoId={id} papel="FORNECEDOR" />
    </Pagina>
  );
}
