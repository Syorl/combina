import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { SeloNota } from '@/components/ui/selo-nota';
import { Conversa } from '@/features/chat/conversa';
import { ConvitePush } from '@/features/conta/convite-push';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { DesenhoSelo } from '@/components/ui/selos-confianca';
import { aceitarProposta, cancelarSolicitacao, recusarProposta } from '@/features/solicitacoes/actions';
import { STATUS_PROPOSTA, STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Solicitacao } from '@/types/dominio';

/** "40 min", "3 h", "2 dias": tempo entre o pedido e a proposta. */
function rotuloResposta(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} dias`;
}

export default async function DetalheSolicitacao({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const s = await buscar<Solicitacao>(`/solicitacoes/${id}`);
  const emAberto = s.status === 'PENDENTE' || s.status === 'RESPONDIDA';
  const agora = new Date();

  return (
    <Pagina titulo={`Pedido de orçamento para ${s.perfilFornecedor?.nomeComercial ?? 'fornecedor'}`}>
      {emAberto ? <ConvitePush /> : null}
      <Secao titulo="Resumo">
        <Dados
          itens={[
            [
              'Fornecedor',
              <span key="forn" className="inline-flex flex-wrap items-center gap-2">
                {s.perfilFornecedor ? (
                  <Link href={`/organizador/marketplace/${s.perfilFornecedor.id}`} className={classeLink}>
                    {s.perfilFornecedor.nomeComercial}
                  </Link>
                ) : (
                  'Fornecedor'
                )}
                <SeloNota
                  media={s.perfilFornecedor?.notaMedia}
                  total={s.perfilFornecedor?.totalAvaliacoes}
                  novoNoCombina={s.perfilFornecedor?.novoNoCombina}
                  modo="padrao"
                />
              </span>,
            ],
            ['Situação', <Selo key="s" cor="azul">{STATUS_SOLICITACAO[s.status]}</Selo>],
            ['Evento', <Link key="e" href={`/organizador/eventos/${s.evento.id}`} className={classeLink}>{s.evento.nome}</Link>],
            ['Data do evento', formatarData(s.evento.data)],
            ['Serviço', s.servico?.titulo ?? '—'],
            ['Mensagem', s.mensagem],
            ...(s.combo ? ([['Combo', <Link key="c" href={`/organizador/combos/${s.combo.id}`} className={classeLink}>{s.combo.nome} ({s.combo.descontoPercentual}% de desconto)</Link>]] as Array<[string, React.ReactNode]>) : []),
            ...(s.moodboardAnexado ? ([['Moodboard', <Link key="m" href={`/organizador/eventos/${s.evento.id}/moodboard`} className={classeLink}>Anexado: o fornecedor vê as suas referências</Link>]] as Array<[string, React.ReactNode]>) : []),
            ...(s.motivoRecusa ? ([['Motivo da recusa', s.motivoRecusa]] as Array<[string, string]>) : []),
          ]}
        />
        {emAberto ? (
          <AcaoConfirmada
            acao={cancelarSolicitacao.bind(null, id)}
            rotulo="Cancelar pedido"
            perigo
            confirmacao="Cancelar este pedido de orçamento? O fornecedor deixará de poder responder."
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
                  {p.descontoComboPercentual ? <p className="text-xs font-bold text-combina-primary-dark">Já com {p.descontoComboPercentual}% de desconto do combo</p> : null}
                  <p className="text-sm">{p.descricao}</p>
                  <dl className="grid grid-cols-3 gap-2 rounded-xl bg-combina-background p-3 text-sm">
                    <div><dt className="text-combina-text-muted">Sinal ({p.percentualSinal}%)</dt><dd className="font-bold">{formatarBRL(p.valorSinal)}</dd></div>
                    <div><dt className="text-combina-text-muted">Saldo</dt><dd className="font-bold">{formatarBRL(p.saldoRestante)}</dd></div>
                    <div><dt className="text-combina-text-muted">Total</dt><dd className="font-bold">{formatarBRL(p.valor)}</dd></div>
                  </dl>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-combina-text-muted">
                    <span>
                      Válida até {formatarData(p.validaAte, false)}
                      {vencida && p.status === 'ENVIADA' ? ' (vencida)' : ''}
                    </span>
                    {(() => {
                      const ms = new Date(p.criadoEm).getTime() - new Date(s.criadoEm).getTime();
                      const rapida = ms < 2 * 3_600_000;
                      return (
                        <span className={`inline-flex items-center gap-1.5 ${rapida ? 'font-semibold text-combina-success-text' : ''}`}>
                          <DesenhoSelo tipo="rapido" tamanho={14} />
                          Respondeu em {rotuloResposta(ms)}
                        </span>
                      );
                    })()}
                  </div>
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
