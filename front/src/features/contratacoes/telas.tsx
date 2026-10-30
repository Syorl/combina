import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { SETE_DIAS_MS, formatarBRL, formatarData, metadeDecimal } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, Pagina as PaginaApi } from '@/types/dominio';
import { Conversa } from '@/features/chat/conversa';
import { avaliarContratacao, cancelarContratacao } from './actions';
import { FormAvaliacao } from './form-avaliacao';

type Visao = 'organizador' | 'fornecedor';

const estrelas = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

function seloStatus(c: Contratacao) {
  return <Selo cor={c.status === 'ATIVA' ? 'verde' : 'vermelho'}>{c.status === 'ATIVA' ? 'Ativa' : 'Cancelada'}</Selo>;
}

export async function ListaContratacoes({ visao, pagina: paginaParam }: { visao: Visao; pagina?: string }) {
  const pagina = lerPagina(paginaParam);
  const resposta = await buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina titulo="Contratações">
      {resposta.dados.length === 0 ? (
        <Vazio>
          {visao === 'organizador'
            ? 'Nenhuma contratação ainda. Quando você aceitar uma proposta, ela aparece aqui.'
            : 'Nenhuma contratação ainda. Quando um organizador aceitar sua proposta, ela aparece aqui.'}
        </Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-combina-border-base bg-white p-4">
              <div>
                <Link href={`/${visao}/contratacoes/${c.id}`} className={`${classeLink} font-medium`}>
                  {c.evento.nome} · {visao === 'organizador' ? c.perfilFornecedor.nomeComercial : c.evento.organizador.nome}
                </Link>
                <p className="text-sm text-combina-text-muted">{formatarData(c.evento.data, false)} · {formatarBRL(c.valor)}</p>
              </div>
              {seloStatus(c)}
            </li>
          ))}
        </ul>
      )}
      <Paginacao base={`/${visao}/contratacoes`} pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}

/** Texto da confirmação com o reembolso esperado pela regra (informativo: vale o que a API devolver). */
function confirmacaoCancelamento(c: Contratacao, visao: Visao): string {
  if (visao === 'fornecedor') {
    return `Cancelar esta contratação? O organizador recebe reembolso de 100% (${formatarBRL(c.valor)}) e o cancelamento conta como penalidade no seu perfil, visível no marketplace.`;
  }
  const integral = new Date(c.evento.data).getTime() - Date.now() >= SETE_DIAS_MS;
  const reembolso = integral ? c.valor : metadeDecimal(c.valor);
  return integral
    ? `Cancelar esta contratação? Faltam 7 dias ou mais para o evento: reembolso esperado de 100% (${formatarBRL(reembolso)}). Pagamento simulado.`
    : `Cancelar esta contratação? Faltam menos de 7 dias para o evento: reembolso esperado de 50% (${formatarBRL(reembolso)}) de ${formatarBRL(c.valor)}. Pagamento simulado.`;
}

export async function DetalheContratacao({ id: idBruto, visao }: { id: string; visao: Visao }) {
  const id = exigirUuid(idBruto);
  const c = await buscar<Contratacao>(`/contratacoes/${id}`);
  const autor = visao === 'organizador' ? 'ORGANIZADOR' : 'FORNECEDOR';
  const eventoPassou = new Date(c.evento.data) <= new Date();
  const podeCancelar = c.status === 'ATIVA' && !eventoPassou;
  const jaAvaliei = c.avaliacoes.some((a) => a.autor === autor);
  const podeAvaliar = c.status === 'ATIVA' && eventoPassou && !jaAvaliei;
  const rotuloAutor = { ORGANIZADOR: 'Organizador', FORNECEDOR: 'Fornecedor' } as const;

  return (
    <Pagina titulo={`Contratação: ${c.evento.nome}`}>
      <Secao titulo="Resumo">
        <Dados
          itens={[
            ['Situação', <span key="s">{seloStatus(c)}</span>],
            ['Valor', formatarBRL(c.valor)],
            ['Evento', `${c.evento.nome} · ${formatarData(c.evento.data)}`],
            ['Local', `${c.evento.endereco ? `${c.evento.endereco} · ` : ''}${c.evento.cidade}/${c.evento.uf}`],
            ['Organizador', c.evento.organizador.nome],
            ['Fornecedor', `${c.perfilFornecedor.nomeComercial} · ${c.perfilFornecedor.cidade}/${c.perfilFornecedor.uf}`],
            ['Telefone do fornecedor', c.perfilFornecedor.telefone ?? '—'],
            ['Proposta aceita', c.proposta.descricao],
          ]}
        />
      </Secao>

      {c.status === 'CANCELADA' ? (
        <section aria-label="Cancelamento" className="flex flex-col gap-2 rounded-2xl border-2 border-combina-danger-text/40 bg-combina-danger-bg p-4">
          <h2 className="text-lg font-semibold text-combina-danger-text">Contratação cancelada</h2>
          <Dados
            itens={[
              ['Cancelada por', c.canceladoPor ? rotuloAutor[c.canceladoPor] : '—'],
              ['Em', c.canceladaEm ? formatarData(c.canceladaEm) : '—'],
              ['Motivo', c.motivoCancelamento ?? '—'],
            ]}
          />
          {c.canceladoPor === 'FORNECEDOR' ? (
            <p className="text-sm">Cancelamentos feitos pelo fornecedor contam como penalidade no perfil dele.</p>
          ) : null}
        </section>
      ) : null}

      <Secao titulo="Pagamento">
        <p className="text-sm text-combina-text-muted">Pagamento simulado: nenhum valor real é cobrado nesta versão.</p>
        {c.pagamentos.length === 0 ? (
          <Vazio>Nenhum pagamento registrado.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {c.pagamentos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{p.tipo === 'PAGAMENTO' ? 'Pagamento' : 'Reembolso'} · {formatarData(p.criadoEm)}</span>
                <span>
                  {formatarBRL(p.valor)} <Selo cor={p.tipo === 'REEMBOLSO' ? 'amarelo' : 'verde'}>{p.tipo === 'REEMBOLSO' ? 'Reembolsado' : p.status === 'PAGO' ? 'Pago' : p.status}</Selo>{' '}
                  <Selo>{p.modo === 'SIMULADO' ? 'Simulado' : p.modo}</Selo>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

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

      {c.status === 'ATIVA' || c.avaliacoes.length > 0 ? (
        <Secao titulo="Avaliações">
          {c.avaliacoes.length === 0 ? (
            <Vazio>
              {eventoPassou ? 'Ainda não há avaliações para esta contratação.' : 'As avaliações ficam disponíveis depois da data do evento.'}
            </Vazio>
          ) : (
            <ul className="flex flex-col gap-3">
              {c.avaliacoes.map((a) => (
                <li key={a.id} className="flex flex-col gap-1 rounded-xl border border-combina-border-base p-3">
                  <p className="text-sm font-semibold">
                    {rotuloAutor[a.autor]}{a.autor === autor ? ' (você)' : ''} ·{' '}
                    <span aria-label={`${a.nota} de 5`}>{estrelas(a.nota)}</span>
                  </p>
                  {a.comentario ? <p className="text-sm">{a.comentario}</p> : null}
                  <p className="text-xs text-combina-text-muted">{formatarData(a.criadoEm)}</p>
                </li>
              ))}
            </ul>
          )}
          {podeAvaliar ? (
            <div className="flex flex-col gap-2 border-t border-combina-border-light pt-3">
              <h3 className="font-medium">Sua avaliação</h3>
              <FormAvaliacao acao={avaliarContratacao.bind(null, visao, id)} />
            </div>
          ) : null}
        </Secao>
      ) : null}

      <Conversa solicitacaoId={c.proposta.solicitacaoId} papel={autor} />

      <Link href={`/${visao}/contratacoes`} className={classeLink}>← Voltar às contratações</Link>
    </Pagina>
  );
}
