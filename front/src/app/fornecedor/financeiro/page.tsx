import Link from 'next/link';
import { Icone } from '@/components/ui/icones';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { STATUS_PAGAMENTO_ROTULO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { ExtratoFinanceiro, ResumoFinanceiro } from '@/types/dominio';

export const metadata = { title: 'Financeiro' };

const COR = { PAGO: 'verde', EM_CUSTODIA: 'azul', REPASSADO: 'verde', REEMBOLSADO: 'amarelo' } as const;
const TIPO = { PAGAMENTO: 'Pagamento', SINAL: 'Sinal', SALDO: 'Saldo', REEMBOLSO: 'Reembolso' } as const;

/** Resumo de saldos e extrato paginado dos pagamentos do fornecedor (valores simulados, como no resto do app). */
export default async function Financeiro({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const [resumo, extrato] = await Promise.all([
    buscar<ResumoFinanceiro>('/fornecedores/financeiro'),
    buscar<ExtratoFinanceiro>('/fornecedores/financeiro/extrato', { query: { pagina, limite: 15 } }),
  ]);

  const secundarios: Array<[string, string, string]> = [
    ['Recebido', resumo.recebido, 'Já repassado a você'],
    ['Em pré-reserva', resumo.emPreReserva, 'Sinais aguardando pagamento'],
    ['Total contratado', resumo.totalContratado, 'Contratações ativas'],
    ['Reembolsado', resumo.reembolsado, 'Devolvido a organizadores'],
  ];

  return (
    <Pagina titulo="Financeiro" descricao="Quanto já entrou, quanto está a caminho e cada lançamento das suas contratações.">
      {/* Uma folha só: o número que importa (a receber) em destaque e os demais calmos, separados por divisores. */}
      <section aria-label="Resumo financeiro" className="anim-entrar flex flex-col overflow-hidden rounded-[18px] border border-combina-border-base bg-combina-surface md:flex-row">
        <div className="flex flex-col gap-1 bg-combina-primary-light p-5 md:w-[38%] md:p-6">
          <span className="text-sm font-semibold text-combina-primary-dark">A receber</span>
          <span className="font-display text-[36px] font-bold leading-[1.1] tracking-[-0.02em] tabular-nums text-combina-dark">{formatarBRL(resumo.aReceber)}</span>
          <span className="text-sm text-combina-text-muted">Em custódia até o repasse, 2 dias úteis depois do evento.</span>
        </div>
        <dl className="grid flex-1 grid-cols-2 divide-combina-border-light max-md:divide-y md:grid-cols-4 md:divide-x">
          {secundarios.map(([rotulo, valor, ajuda]) => (
            <div key={rotulo} className="flex flex-col gap-0.5 p-4 md:p-5">
              <dt className="text-xs font-semibold text-combina-text-muted">{rotulo}</dt>
              <dd className="font-display text-lg font-semibold tabular-nums text-combina-dark">{formatarBRL(valor)}</dd>
              <dd className="text-xs text-combina-text-muted">{ajuda}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Secao titulo="Próximos repasses">
        {resumo.proximosRepasses.length === 0 ? (
          <Vazio icone="carteira">Nenhum repasse previsto. O repasse acontece 2 dias úteis depois do evento, se não houver ocorrência aberta.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {resumo.proximosRepasses.map((r) => (
              <li key={r.contratacaoId}>
                <Link href={`/fornecedor/contratacoes/${r.contratacaoId}`} className="group flex min-h-16 items-center gap-3 py-3 first:pt-0">
                  <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-combina-success-bg text-combina-success-text">
                    <Icone nome="carteira" tamanho={18} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-bold group-hover:underline">{r.eventoNome}</span>
                    <span className="text-sm text-combina-text-muted">Previsto para {formatarData(r.dataPrevista, false)}</span>
                  </span>
                  <span className="font-display text-[17px] font-semibold tabular-nums">{formatarBRL(r.valor)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Extrato">
        {extrato.dados.length === 0 ? (
          <Vazio icone="lista">Nenhum lançamento ainda. Os sinais e saldos pagos pelos organizadores aparecem aqui.</Vazio>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 md:-mx-7 md:px-7">
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">Pagamentos recebidos e reembolsos</caption>
              <thead>
                <tr className="border-b border-combina-border-base text-xs font-semibold text-combina-text-muted">
                  <th scope="col" className="py-2 pr-3">Data</th>
                  <th scope="col" className="py-2 pr-3">Evento</th>
                  <th scope="col" className="py-2 pr-3">Tipo</th>
                  <th scope="col" className="py-2 pr-3">Situação</th>
                  <th scope="col" className="py-2 pr-3">Recibo</th>
                  <th scope="col" className="py-2 text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {extrato.dados.map((l) => (
                  <tr key={l.id} className="border-b border-combina-border-light">
                    <td className="py-3 pr-3">{formatarData(l.criadoEm, false)}</td>
                    <td className="py-3 pr-3"><Link href={`/fornecedor/contratacoes/${l.contratacaoId}`} className={classeLink}>{l.eventoNome}</Link></td>
                    <td className="py-3 pr-3">{TIPO[l.tipo]}{l.forma ? ` · ${l.forma === 'PIX' ? 'Pix' : 'Cartão'}` : ''}</td>
                    <td className="py-3 pr-3"><Selo cor={COR[l.status]}>{STATUS_PAGAMENTO_ROTULO[l.status]}</Selo></td>
                    <td className="py-3 pr-3 text-xs">{l.recibo ?? '—'}</td>
                    <td className="py-3 text-right font-bold tabular-nums">{l.tipo === 'REEMBOLSO' ? '−' : ''}{formatarBRL(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Paginacao base="/fornecedor/financeiro" pagina={extrato.pagina} totalPaginas={extrato.totalPaginas} />
        <Dados itens={[['Observação', 'Pagamentos simulados nesta versão: nenhum valor real é movimentado.']]} />
      </Secao>
    </Pagina>
  );
}
