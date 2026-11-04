import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Paginacao, Secao, Selo, Vazio, classeBotao, classeLink, lerPagina } from '@/components/ui/blocos';
import { STATUS_PAGAMENTO_ROTULO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario } from '@/lib/servidor';

export const metadata = { title: 'Pagamentos' };

interface Creditos {
  saldoTotal: string;
  creditos: Array<{ id: string; valor: number; saldo: number; expiraEm: string; usadoEm: string | null; criadoEm: string; expirado: boolean; eventoOrigemNome: string | null }>;
}
interface Recibos {
  dados: Array<{ id: string; recibo: string; tipo: string; valor: string; status: keyof typeof STATUS_PAGAMENTO_ROTULO; forma: string | null; criadoEm: string; contratacao: { id: string; evento: { nome: string }; fornecedor: { nomeComercial: string } } }>;
  pagina: number;
  totalPaginas: number;
}

const TIPO: Record<string, string> = { SINAL: 'Sinal', SALDO: 'Saldo', PAGAMENTO: 'Pagamento', REEMBOLSO: 'Reembolso' };

export default async function Pagamentos({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const usuario = await exigirUsuario();
  if (usuario.perfil === 'FORNECEDOR') {
    return (
      <Pagina titulo="Pagamentos">
        <Secao titulo="Seus recebimentos">
          <p className="text-sm">Saldos, próximos repasses e o extrato dos seus recebimentos ficam no Financeiro.</p>
          <Link href="/fornecedor/financeiro" className={`${classeBotao} self-start`}>Abrir o Financeiro</Link>
        </Secao>
      </Pagina>
    );
  }
  if (usuario.perfil !== 'ORGANIZADOR') {
    return (
      <Pagina titulo="Pagamentos">
        <Vazio icone="carteira">Contas de administração não têm pagamentos.</Vazio>
      </Pagina>
    );
  }
  const pagina = lerPagina((await searchParams).pagina);
  const [creditos, recibos] = await Promise.all([
    buscar<Creditos>('/conta/creditos'),
    buscar<Recibos>('/conta/recibos', { query: { pagina, porPagina: 10 } }),
  ]);

  return (
    <Pagina titulo="Pagamentos">
      <Secao titulo="Créditos disponíveis">
        <p className="text-3xl font-extrabold tabular-nums tracking-[-0.6px]">{formatarBRL(creditos.saldoTotal)}</p>
        <p className="text-sm text-combina-text-muted">O crédito abate o sinal da próxima contratação (válido por 12 meses).</p>
        {creditos.creditos.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {creditos.creditos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-combina-background px-4 py-3 text-sm">
                <span>
                  {c.eventoOrigemNome ? `Cancelamento em ${c.eventoOrigemNome}` : 'Crédito'} · {formatarData(c.criadoEm, false)}
                </span>
                <span className="flex items-center gap-2">
                  <strong>{formatarBRL(c.saldo.toFixed(2))}</strong> de {formatarBRL(c.valor.toFixed(2))}
                  {c.expirado ? <Selo cor="cinza">expirado</Selo> : c.saldo === 0 ? <Selo cor="cinza">usado</Selo> : <Selo cor="verde">até {formatarData(c.expiraEm, false)}</Selo>}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Secao>

      <Secao titulo="Recibos">
        {recibos.dados.length === 0 ? (
          <Vazio icone="documento">Você ainda não tem recibos. Eles aparecem aqui depois de pagar um sinal.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {recibos.dados.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-combina-border-base px-4 py-3 text-sm">
                <span>
                  <strong>{r.recibo}</strong> · {TIPO[r.tipo] ?? r.tipo}{r.forma ? ` · ${r.forma === 'PIX' ? 'Pix' : 'Cartão'}` : ''}
                  <br />
                  <Link href={`/organizador/contratacoes/${r.contratacao.id}`} className={classeLink}>{r.contratacao.evento.nome} · {r.contratacao.fornecedor.nomeComercial}</Link>
                  <br />
                  <span className="text-xs text-combina-text-muted">{formatarData(r.criadoEm)}</span>
                </span>
                <span className="flex items-center gap-2"><strong>{formatarBRL(r.valor)}</strong><Selo>{STATUS_PAGAMENTO_ROTULO[r.status]}</Selo></span>
              </li>
            ))}
          </ul>
        )}
        <Paginacao base="/conta/pagamentos" pagina={recibos.pagina} totalPaginas={recibos.totalPaginas} />
        <Dados itens={[['Observação', 'Pagamentos simulados nesta versão: nenhum valor real é cobrado.']]} />
      </Secao>
    </Pagina>
  );
}
