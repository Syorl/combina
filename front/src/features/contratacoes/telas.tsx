import Link from 'next/link';
import { AbrirFolha } from '@/components/ui/abrir-folha';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Celebracao } from '@/components/ui/celebracao';
import { abrirOcorrencia } from '@/features/ocorrencias/actions';
import { FormOcorrencia } from '@/features/ocorrencias/formularios';
import { Dados, ItemLista, LinkVoltar, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { SeloNota } from '@/components/ui/selo-nota';
import { FORMAS_PAGAMENTO, SETE_DIAS_MS, STATUS_CONTRATACAO, formatarBRL, formatarData, metadeDecimal, somarDecimais } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, ContratoDigital, MeusCreditos, Pagamento, Pagina as PaginaApi } from '@/types/dominio';
import { ResumoContrato } from './contrato';
import { Conversa } from '@/features/chat/conversa';
import { avaliarContratacao, cancelarContratacao, pagarSaldo, pagarSinal } from './actions';
import { CartaoAvaliarContratacao } from './cartao-avaliar-contratacao';
import { ContagemRegressiva } from './contagem';
import { FormPagamento } from './form-pagamento';
import { FormAvaliacao } from '@/features/avaliacoes/form-avaliacao';
import { rotuloEtiqueta } from '@/features/avaliacoes/etiquetas';
import { formatarNota } from '@/features/avaliacoes/rotulos';
import { CheckinDiaD } from './checkin-dia-d';

type Visao = 'organizador' | 'fornecedor';

const estrelas = (n: number | string) => '★'.repeat(Math.round(Number(n))) + '☆'.repeat(5 - Math.round(Number(n)));

const COR_STATUS = { PRE_RESERVADA: 'amarelo', ATIVA: 'verde', CANCELADA: 'vermelho', EXPIRADA: 'cinza' } as const;

function seloStatus(c: Contratacao) {
  return <Selo cor={COR_STATUS[c.status]}>{STATUS_CONTRATACAO[c.status]}</Selo>;
}

const PAGAMENTOS_ENTRADA = ['PAGAMENTO', 'SINAL', 'SALDO'];
const TIPO_PAGAMENTO = { PAGAMENTO: 'Pagamento', SINAL: 'Sinal', SALDO: 'Saldo', REEMBOLSO: 'Reembolso' } as const;
const STATUS_PAGAMENTO = { PAGO: 'Pago', EM_CUSTODIA: 'Em custódia', REPASSADO: 'Repassado ao fornecedor', REEMBOLSADO: 'Reembolsado' } as const;

/** Total que o organizador já pagou (sinal + saldo): base do reembolso. Sem pagamentos registrados, nada foi pago. */
const totalPago = (c: Contratacao) =>
  somarDecimais(...c.pagamentos.filter((p) => PAGAMENTOS_ENTRADA.includes(p.tipo) && p.status !== 'REEMBOLSADO').map((p) => p.valor));
const emCustodia = (c: Contratacao) => somarDecimais(...c.pagamentos.filter((p) => p.status === 'EM_CUSTODIA').map((p) => p.valor));

export async function ListaContratacoes({ visao, pagina: paginaParam }: { visao: Visao; pagina?: string }) {
  const pagina = lerPagina(paginaParam);
  const resposta = await buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina
      titulo="Contratações"
      descricao={visao === 'organizador' ? 'Tudo o que você já contratou: sinal, saldo, contrato e a conversa com cada fornecedor.' : 'Os eventos que já contrataram você: pagamentos, contrato e a conversa com cada organizador.'}
    >
      {resposta.dados.length === 0 ? (
        <Vazio icone="documento">
          {visao === 'organizador'
            ? 'Nenhuma contratação ainda. Quando você aceitar uma proposta, ela aparece aqui.'
            : 'Nenhuma contratação ainda. Quando um organizador aceitar sua proposta, ela aparece aqui.'}
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((c, i) => {
            const repOutra = visao === 'organizador' ? c.perfilFornecedor : c.evento.organizador;
            const nomeOutra = visao === 'organizador' ? c.perfilFornecedor.nomeComercial : c.evento.organizador.nome;
            return (
              <ItemLista
                key={c.id}
                href={`/${visao}/contratacoes/${c.id}`}
                indice={i}
                data={c.evento.data}
                titulo={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span>{nomeOutra}</span>
                    {repOutra.totalAvaliacoes !== undefined || repOutra.novoNoCombina !== undefined ? (
                      <SeloNota
                        media={repOutra.notaMedia}
                        total={repOutra.totalAvaliacoes}
                        novoNoCombina={repOutra.novoNoCombina}
                        modo="compacto"
                      />
                    ) : null}
                  </span>
                }
                detalhe={`${c.evento.nome}${c.status === 'PRE_RESERVADA' && c.preReservaExpiraEm ? `, sinal até ${formatarData(c.preReservaExpiraEm)}` : ''}`}
                valor={formatarBRL(c.valor)}
                status={seloStatus(c)}
              />
            );
          })}
        </ul>
      )}
      <Paginacao base={`/${visao}/contratacoes`} pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}

/** Texto da confirmação com o reembolso esperado, calculado sobre o que já foi pago (informativo: vale o que a API devolver). */
function confirmacaoCancelamento(c: Contratacao, visao: Visao): string {
  const pago = totalPago(c);
  if (visao === 'fornecedor') {
    return `Cancelar esta contratação? O organizador recebe reembolso de 100% do que já pagou (${formatarBRL(pago)}) e ganha R$ 100,00 de crédito; o cancelamento conta como penalidade no seu perfil, visível no marketplace.`;
  }
  const integral = new Date(c.evento.data).getTime() - Date.now() >= SETE_DIAS_MS;
  const reembolso = integral ? pago : metadeDecimal(pago);
  return integral
    ? `Cancelar esta contratação? Faltam 7 dias ou mais para o evento: reembolso esperado de 100% do que você já pagou (${formatarBRL(reembolso)}). Pagamento simulado.`
    : `Cancelar esta contratação? Faltam menos de 7 dias para o evento: reembolso esperado de 50% (${formatarBRL(reembolso)}) do que você já pagou (${formatarBRL(pago)}). Pagamento simulado.`;
}


function LinhaPagamento({ p }: { p: Pagamento }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>
        {TIPO_PAGAMENTO[p.tipo]} · {formatarData(p.criadoEm)}
        {p.forma ? ` · ${FORMAS_PAGAMENTO[p.forma]}` : ''}
        {p.recibo ? ` · recibo ${p.recibo}` : ''}
      </span>
      <span>
        {formatarBRL(p.valor)}{' '}
        <Selo cor={p.tipo === 'REEMBOLSO' || p.status === 'REEMBOLSADO' ? 'amarelo' : p.status === 'EM_CUSTODIA' ? 'azul' : 'verde'}>
          {p.tipo === 'REEMBOLSO' ? 'Reembolsado' : STATUS_PAGAMENTO[p.status]}
        </Selo>{' '}
        <Selo>{p.modo === 'SIMULADO' ? 'Simulado' : p.modo}</Selo>
      </span>
    </li>
  );
}

export async function DetalheContratacao({ id: idBruto, visao }: { id: string; visao: Visao }) {
  const id = exigirUuid(idBruto);
  const c = await buscar<Contratacao>(`/contratacoes/${id}`);
  const autor = visao === 'organizador' ? 'ORGANIZADOR' : 'FORNECEDOR';
  const eventoPassou = new Date(c.evento.data) <= new Date();
  const preReservada = c.status === 'PRE_RESERVADA' && Boolean(c.preReservaExpiraEm) && new Date(c.preReservaExpiraEm as string) > new Date();
  const ativa = c.status === 'ATIVA';
  const podeCancelar = ativa && !eventoPassou;
  const diasDesdeEvento = (new Date().getTime() - new Date(c.evento.data).getTime()) / 86_400_000;
  const podeAbrirOcorrencia = ativa && eventoPassou && diasDesdeEvento <= 7;
  const saldoAPagar = ativa && !c.saldoPagoEm && Number(c.saldoRestante) > 0;
  const jaAvaliei = c.avaliacoes.some((a) => a.autor === autor);
  const podeAvaliar = ativa && eventoPassou && !jaAvaliei;
  const rotuloAutor = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor' } as const;
  // Crédito do organizador (só é pedido onde há sinal a pagar).
  const creditos = visao === 'organizador' && preReservada ? await chamarApi<MeusCreditos>('/contratacoes/meus-creditos') : null;
  const credito = creditos?.ok ? creditos.dados?.saldoDisponivel : undefined;
  // Contrato (f7-04): se a rota falhar, a página segue sem o cartão.
  const contrato = c.status === 'EXPIRADA' ? null : await chamarApi<ContratoDigital>(`/contratacoes/${id}/contrato`);
  const reembolsos = c.pagamentos.filter((p) => p.tipo === 'REEMBOLSO');
  const valorEmCustodia = emCustodia(c);
  // Recompensa discreta logo depois do pagamento do sinal e da avaliação (janela de 2 minutos).
  const agora = new Date().getTime();
  const recente = (iso: string | null | undefined) => Boolean(iso) && agora - new Date(iso as string).getTime() < 120_000;
  const sinalRecemPago = ativa && recente(c.sinalPagoEm);
  const avaliacaoRecente = c.avaliacoes.some((a) => a.autor === autor && recente(a.criadoEm));

  return (
    <Pagina titulo={`Contratação: ${c.evento.nome}`}>
      {sinalRecemPago ? (
        <Celebracao titulo="Contratação confirmada!" texto={`Sinal pago: a data está garantida com ${c.perfilFornecedor.nomeComercial}.`} />
      ) : null}
      {avaliacaoRecente ? <Celebracao titulo="Obrigado pela sua avaliação!" texto="Ela ajuda outras pessoas a escolher bem." /> : null}
      {contrato?.ok && contrato.dados ? <ResumoContrato contrato={contrato.dados} visao={visao} id={id} /> : null}
      {ativa ? (
        <CheckinDiaD
          contratacaoId={id}
          etapaInicial={c.etapaDiaD}
          eventoData={c.evento.data}
          visao={visao}
        />
      ) : null}
      <Secao titulo="Resumo">
        <Dados
          itens={[
            ['Situação', <span key="s">{seloStatus(c)}</span>],
            ['Valor total', formatarBRL(c.valor)],
            [`Sinal (${c.percentualSinal}%)`, c.sinalPagoEm ? `${formatarBRL(c.valorSinal)} · pago em ${formatarData(c.sinalPagoEm)}${c.reciboSinal ? ` · recibo ${c.reciboSinal}` : ''}` : formatarBRL(c.valorSinal)],
            ['Saldo', c.saldoPagoEm ? `${formatarBRL(c.saldoRestante)} · pago em ${formatarData(c.saldoPagoEm)}${c.reciboSaldo ? ` · recibo ${c.reciboSaldo}` : ''}` : formatarBRL(c.saldoRestante)],
            ...(c.saldoVenceEm && !c.saldoPagoEm && ativa ? ([['Saldo vence em', formatarData(c.saldoVenceEm, false)]] as Array<[string, string]>) : []),
            ...(Number(c.creditoUsado) > 0 ? ([['Crédito aplicado no sinal', formatarBRL(c.creditoUsado)]] as Array<[string, string]>) : []),
            ['Evento', `${c.evento.nome} · ${formatarData(c.evento.data)}`],
            ['Local', c.evento.endereco ? `${c.evento.endereco} · ${c.evento.cidade}/${c.evento.uf}` : `${c.evento.cidade}/${c.evento.uf} (endereço liberado depois do sinal)`],
            [
              'Organizador',
              <span key="org" className="inline-flex flex-wrap items-center gap-2">
                <span>{c.evento.organizador.nome}</span>
                {visao === 'fornecedor' ? (
                  <SeloNota
                    media={c.evento.organizador.notaMedia}
                    total={c.evento.organizador.totalAvaliacoes}
                    novoNoCombina={c.evento.organizador.novoNoCombina}
                    modo="padrao"
                  />
                ) : null}
              </span>,
            ],
            [
              'Fornecedor',
              <span key="forn" className="inline-flex flex-wrap items-center gap-2">
                <span>{`${c.perfilFornecedor.nomeComercial} · ${c.perfilFornecedor.cidade}/${c.perfilFornecedor.uf}`}</span>
                {visao === 'organizador' ? (
                  <SeloNota
                    media={c.perfilFornecedor.notaMedia}
                    total={c.perfilFornecedor.totalAvaliacoes}
                    novoNoCombina={c.perfilFornecedor.novoNoCombina}
                    modo="padrao"
                  />
                ) : null}
              </span>,
            ],
            ['Telefone do fornecedor', c.perfilFornecedor.telefone ?? '—'],
            ['Proposta aceita', c.proposta.descricao],
          ]}
        />
      </Secao>

      {preReservada ? (
        <section aria-label="Pré-reserva" className="flex flex-col gap-3 rounded-2xl border-2 border-combina-warning-text/40 bg-combina-warning-bg p-5">
          <h2 className="font-display text-xl font-bold">Data pré-reservada</h2>
          <p className="text-sm">
            {visao === 'organizador'
              ? 'A data está reservada para você até o sinal ser pago. Depois disso ela volta para a agenda do fornecedor.'
              : 'A data está reservada para o organizador até ele pagar o sinal. O endereço do evento só aparece depois do pagamento.'}
          </p>
          <p>
            Tempo restante: <ContagemRegressiva ate={c.preReservaExpiraEm as string} />
            <span className="text-sm"> (até {formatarData(c.preReservaExpiraEm as string)})</span>
          </p>
          {visao === 'organizador' ? (
            <>
              <p className="text-sm">
                Sinal a pagar: <strong>{formatarBRL(c.valorSinal)}</strong> ({c.percentualSinal}% de {formatarBRL(c.valor)}). O saldo de {formatarBRL(c.saldoRestante)} é pago até o dia do evento.
                {credito && Number(credito) > 0 ? ` Você tem ${formatarBRL(credito)} de crédito, que pode abater o sinal.` : ''}
              </p>
              <FormPagamento acao={pagarSinal.bind(null, id)} valor={c.valorSinal} enviar="Pagar sinal" credito={credito} />
            </>
          ) : null}
        </section>
      ) : null}

      {c.status === 'EXPIRADA' || (c.status === 'PRE_RESERVADA' && !preReservada) ? (
        <section aria-label="Pré-reserva expirada" className="flex flex-col gap-2 rounded-2xl border-2 border-combina-danger-text/40 bg-combina-danger-bg p-4">
          <h2 className="font-display text-lg font-semibold text-combina-danger-text">A pré-reserva expirou</h2>
          <p className="text-sm">
            {visao === 'organizador'
              ? 'O sinal não foi pago em 48 horas, então a data voltou para a agenda do fornecedor. Nada foi cobrado. Você pode pedir uma nova proposta.'
              : 'O organizador não pagou o sinal em 48 horas. A data voltou para a sua agenda.'}
          </p>
          {visao === 'organizador' ? (
            <Link href={`/organizador/solicitacoes/${c.proposta.solicitacaoId}`} className={classeLink}>Ver o pedido de orçamento</Link>
          ) : null}
        </section>
      ) : null}

      {c.status === 'CANCELADA' ? (
        <section aria-label="Cancelamento" className="flex flex-col gap-2 rounded-2xl border-2 border-combina-danger-text/40 bg-combina-danger-bg p-4">
          <h2 className="font-display text-lg font-semibold text-combina-danger-text">Contratação cancelada</h2>
          <Dados
            itens={[
              ['Cancelada por', c.canceladoPor ? rotuloAutor[c.canceladoPor] : '—'],
              ['Em', c.canceladaEm ? formatarData(c.canceladaEm) : '—'],
              ['Motivo', c.motivoCancelamento ?? '—'],
              ['Reembolso sobre o valor pago', reembolsos.length > 0 ? formatarBRL(somarDecimais(...reembolsos.map((p) => p.valor))) : 'Nenhum valor pago para reembolsar'],
            ]}
          />
          {c.canceladoPor === 'FORNECEDOR' ? (
            <p className="text-sm">
              {visao === 'organizador'
                ? 'Como o fornecedor cancelou, você recebeu R$ 100,00 de crédito (válido por 12 meses) para usar em um próximo sinal. '
                : ''}
              Cancelamentos feitos pelo fornecedor contam como penalidade no perfil dele.
            </p>
          ) : null}
          {c.canceladoPor === 'FORNECEDOR' && visao === 'organizador' ? (
            <Link href={`/organizador/contratacoes/${c.id}/substitutos`} className="inline-flex min-h-12 items-center justify-center self-start rounded-xl bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
              Encontrar um substituto
            </Link>
          ) : null}
        </section>
      ) : null}

      {saldoAPagar ? (
        <Secao titulo="Pagar saldo">
          <p className="text-sm">
            Saldo de <strong>{formatarBRL(c.saldoRestante)}</strong>
            {c.saldoVenceEm ? `, com vencimento em ${formatarData(c.saldoVenceEm, false)}` : ''}.
            {visao === 'fornecedor' ? ' O organizador paga pelo app e você é avisado.' : ''}
          </p>
          {visao === 'organizador' ? <FormPagamento acao={pagarSaldo.bind(null, id)} valor={c.saldoRestante} enviar="Pagar saldo" /> : null}
        </Secao>
      ) : null}

      <Secao titulo="Pagamentos">
        <p className="text-sm text-combina-text-muted">Pagamento simulado: nenhum valor real é cobrado nesta versão.</p>
        {Number(valorEmCustodia) > 0 ? (
          <p className="rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">
            {visao === 'organizador'
              ? `${formatarBRL(valorEmCustodia)} do que você pagou fica em custódia na plataforma e é repassado ao fornecedor 2 dias úteis depois do evento.`
              : `${formatarBRL(valorEmCustodia)} em custódia: o repasse para você acontece 2 dias úteis depois do evento, se não houver ocorrência aberta.`}
          </p>
        ) : null}
        {c.repassadoEm ? <p className="text-sm">Repasse feito em {formatarData(c.repassadoEm)}.</p> : null}
        {c.pagamentos.length === 0 ? (
          <Vazio icone="carteira">Nenhum pagamento registrado.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {c.pagamentos.map((p) => (
              <LinhaPagamento key={p.id} p={p} />
            ))}
          </ul>
        )}
      </Secao>

      {podeAbrirOcorrencia ? (
        <Secao titulo="Algo deu errado no evento?">
          <p className="text-sm text-combina-text-muted">Você tem até 7 dias depois do evento para abrir uma ocorrência. Enquanto ela estiver aberta, o repasse ao fornecedor fica congelado.</p>
          <div>
            <AbrirFolha rotulo="Abrir ocorrência" icone="alerta">
              <FormOcorrencia acao={abrirOcorrencia.bind(null, visao, id)} />
            </AbrirFolha>
          </div>
        </Secao>
      ) : null}

      {podeCancelar ? (
        <Secao titulo="Cancelar contratação">
          <AcaoConfirmada
            acao={cancelarContratacao.bind(null, visao, id)}
            rotulo="Cancelar contratação"
            perigo
            confirmacao={confirmacaoCancelamento(c, visao)}
            campoMotivo={{ nome: 'motivo', rotulo: 'Motivo do cancelamento', obrigatorio: true }}
          />
        </Secao>
      ) : null}

      {ativa || c.avaliacoes.length > 0 ? (
        <Secao titulo="Avaliações" id="avaliacao">
          {c.avaliacoes.length === 0 ? (
            <Vazio icone="estrela">
              {eventoPassou ? 'Ainda não há avaliações para esta contratação.' : 'As avaliações ficam disponíveis depois da data do evento.'}
            </Vazio>
          ) : (
            <ul className="flex flex-col gap-3">
              {c.avaliacoes.map((a) => (
                <li key={a.id} className="flex flex-col gap-1 rounded-xl border border-combina-border-base p-3">
                  <p className="text-sm font-semibold">
                    {rotuloAutor[a.autor]}{a.autor === autor ? ' (você)' : ''} ·{' '}
                    <span aria-label={`${formatarNota(a.nota)} de 5`}>{estrelas(a.nota)} {formatarNota(a.nota)}</span>
                  </p>
                  {!a.revelada ? (
                    <p className="rounded-lg bg-combina-warning-bg px-3 py-2 text-xs font-medium text-combina-warning-text">
                      Só você vê esta avaliação por enquanto. Ela aparece para todos quando a outra parte avaliar{a.ocultaAte ? ` ou em ${formatarData(a.ocultaAte, false)}` : ''}.
                    </p>
                  ) : null}
                  {a.etiquetas && a.etiquetas.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {a.etiquetas.map((et) => (
                        <span key={et} className="rounded-full bg-combina-primary-light px-2.5 py-0.5 text-xs font-bold text-combina-primary-dark">
                          {rotuloEtiqueta(et)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {a.comentario ? <p className="text-sm">{a.comentario}</p> : null}
                  {a.resposta ? <p className="rounded-lg bg-combina-background px-3 py-2 text-sm"><strong>Resposta do fornecedor:</strong> {a.resposta}</p> : null}
                  <p className="text-xs text-combina-text-muted">{formatarData(a.criadoEm)}</p>
                </li>
              ))}
            </ul>
          )}
          {podeAvaliar ? (
            <div className="flex flex-col gap-4 border-t border-combina-border-light pt-4">
              <CartaoAvaliarContratacao
                visao={visao}
                contratacaoId={id}
                nomeAlvo={visao === 'organizador' ? c.perfilFornecedor.nomeComercial : c.evento.organizador.nome}
                nomeEvento={c.evento.nome}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-combina-text-muted">Prefere avaliar critério por critério?</span>
                <AbrirFolha rotulo="Avaliar" titulo="Sua avaliação" icone="estrela" variante="secundario">
                  <FormAvaliacao
                    acao={avaliarContratacao.bind(null, visao, id)}
                    aviso="Sua avaliação fica oculta até a outra parte avaliar ou por 14 dias, o que vier primeiro: assim ninguém é influenciado pela nota do outro."
                    itensParaAvaliar={
                      visao === 'organizador' && c.proposta?.descricao
                        ? [{ id: c.proposta.id, nome: c.proposta.descricao, tipo: 'SERVICO' }]
                        : undefined
                    }
                  />
                </AbrirFolha>
              </div>
            </div>
          ) : null}
        </Secao>
      ) : null}

      <Conversa solicitacaoId={c.proposta.solicitacaoId} papel={autor} />

      <LinkVoltar href={`/${visao}/contratacoes`}>Voltar às contratações</LinkVoltar>
    </Pagina>
  );
}
