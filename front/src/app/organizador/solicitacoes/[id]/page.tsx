import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { Conversa } from '@/features/chat/conversa';
import { ConvitePush } from '@/features/conta/convite-push';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { aceitarProposta, cancelarSolicitacao, recusarProposta } from '@/features/solicitacoes/actions';
import { STATUS_PROPOSTA, STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Solicitacao } from '@/types/dominio';

export default async function DetalheSolicitacao({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const s = await buscar<Solicitacao>(`/solicitacoes/${id}`);
  const emAberto = s.status === 'PENDENTE' || s.status === 'RESPONDIDA';
  const agora = new Date();

  return (
    <Pagina titulo={`Solicitação para ${s.perfilFornecedor?.nomeComercial ?? 'fornecedor'}`}>
      {emAberto ? <ConvitePush /> : null}
      <Secao titulo="Resumo">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor="azul">{STATUS_SOLICITACAO[s.status]}</Selo>],
            ['Evento', <Link key="e" href={`/organizador/eventos/${s.evento.id}`} className={classeLink}>{s.evento.nome}</Link>],
            ['Data do evento', formatarData(s.evento.data)],
            ['Serviço', s.servico?.titulo ?? '—'],
            ['Mensagem', s.mensagem],
            ...(s.motivoRecusa ? ([['Motivo da recusa', s.motivoRecusa]] as Array<[string, string]>) : []),
          ]}
        />
        {emAberto ? (
          <AcaoConfirmada
            acao={cancelarSolicitacao.bind(null, id)}
            rotulo="Cancelar solicitação"
            perigo
            confirmacao="Cancelar esta solicitação? O fornecedor deixará de poder responder."
          />
        ) : null}
      </Secao>

      <Secao titulo="Propostas recebidas">
        {s.propostas.length === 0 ? (
          <Vazio icone="documento">O fornecedor ainda não enviou proposta.</Vazio>
        ) : (
          <ListaAnimada className="flex flex-col gap-4">
            {/* Em aberto primeiro: ao recusar, a proposta desce para o fim com animação de layout. */}
            {[...s.propostas].sort((a, b) => Number(b.status === 'ENVIADA') - Number(a.status === 'ENVIADA') || b.criadoEm.localeCompare(a.criadoEm)).map((p, i) => {
              const vencida = new Date(p.validaAte) < agora;
              const aceitavel = p.status === 'ENVIADA' && emAberto && !vencida;
              return (
                <ItemAnimado key={p.id} indice={i} className="flex flex-col gap-3 rounded-xl border border-combina-border-base bg-combina-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-lg font-semibold">{formatarBRL(p.valor)}</p>
                    <Selo cor={p.status === 'ENVIADA' ? 'amarelo' : p.status === 'ACEITA' ? 'verde' : 'cinza'}>
                      {STATUS_PROPOSTA[p.status]}
                    </Selo>
                  </div>
                  <p className="text-sm">{p.descricao}</p>
                  <dl className="grid grid-cols-3 gap-2 rounded-xl bg-combina-background p-3 text-sm">
                    <div><dt className="text-combina-text-muted">Sinal ({p.percentualSinal}%)</dt><dd className="font-bold">{formatarBRL(p.valorSinal)}</dd></div>
                    <div><dt className="text-combina-text-muted">Saldo</dt><dd className="font-bold">{formatarBRL(p.saldoRestante)}</dd></div>
                    <div><dt className="text-combina-text-muted">Total</dt><dd className="font-bold">{formatarBRL(p.valor)}</dd></div>
                  </dl>
                  <p className="text-sm text-combina-text-muted">
                    Válida até {formatarData(p.validaAte, false)}
                    {vencida && p.status === 'ENVIADA' ? ' (vencida)' : ''}
                  </p>
                  {aceitavel ? (
                    <div className="flex flex-col gap-2">
                      <AcaoConfirmada
                        acao={aceitarProposta.bind(null, p.id)}
                        rotulo="Aceitar proposta"
                        confirmacao={`Aceitar a proposta de ${formatarBRL(p.valor)}? A data fica pré-reservada para você por 48 horas: nesse prazo você paga o sinal de ${formatarBRL(p.valorSinal)} (${p.percentualSinal}%) para confirmar. O saldo de ${formatarBRL(p.saldoRestante)} é pago até o dia do evento. Pagamento simulado: nenhum valor real é cobrado.`}
                      />
                      <AcaoConfirmada
                        acao={recusarProposta.bind(null, p.id, id)}
                        rotulo="Recusar proposta"
                        perigo
                        confirmacao="Recusar esta proposta?"
                      />
                    </div>
                  ) : null}
                </ItemAnimado>
              );
            })}
          </ListaAnimada>
        )}
      </Secao>

      <Conversa solicitacaoId={id} papel="ORGANIZADOR" />
    </Pagina>
  );
}
