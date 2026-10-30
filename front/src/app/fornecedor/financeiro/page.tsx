import Link from 'next/link';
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

  const cartoes: Array<[string, string, string]> = [
    ['Recebido', resumo.recebido, 'Já repassado a você'],
    ['A receber', resumo.aReceber, 'Em custódia até o repasse'],
    ['Em pré-reserva', resumo.emPreReserva, 'Sinais aguardando pagamento'],
    ['Total contratado', resumo.totalContratado, 'Contratações ativas'],
    ['Reembolsado', resumo.reembolsado, 'Devolvido a organizadores'],
  ];

  return (
    <Pagina titulo="Financeiro">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cartoes.map(([rotulo, valor, ajuda], i) => (
          <li key={rotulo} className="anim-entrar flex flex-col gap-1 rounded-2xl bg-combina-surface p-4 shadow-card" style={{ ['--i' as string]: i }}>
            <span className="text-xs font-bold uppercase text-combina-text-muted">{rotulo}</span>
            <span className="text-xl font-extrabold tabular-nums tracking-[-0.3px]">{formatarBRL(valor)}</span>
            <span className="text-xs text-combina-text-muted">{ajuda}</span>
          </li>
        ))}
      </ul>

      <Secao titulo="Próximos repasses">
        {resumo.proximosRepasses.length === 0 ? (
          <Vazio icone="carteira">Nenhum repasse previsto. O repasse acontece 2 dias úteis depois do evento, se não houver ocorrência aberta.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {resumo.proximosRepasses.map((r) => (
              <li key={r.contratacaoId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-background px-4 py-3 text-sm">
                <Link href={`/fornecedor/contratacoes/${r.contratacaoId}`} className={`${classeLink} inline-flex min-h-11 items-center`}>{r.eventoNome}</Link>
                <span>
                  <strong>{formatarBRL(r.valor)}</strong> · previsto para {formatarData(r.dataPrevista, false)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Extrato">
        {extrato.dados.length === 0 ? (
          <Vazio icone="lista">Nenhum lançamento ainda.</Vazio>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">Pagamentos recebidos e reembolsos</caption>
              <thead>
                <tr className="border-b border-combina-border-base text-xs uppercase text-combina-text-muted">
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
