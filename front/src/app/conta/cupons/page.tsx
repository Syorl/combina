import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { Vazio, classeBotao } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import type { Cupom, EscopoCupom } from '@/features/cupons/actions';
import { chamarApi } from '@/lib/api';
import { formatarBRL, formatarData } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';

export const metadata = { title: 'Cupons' };

const ONDE_VALE: Record<EscopoCupom, string> = { AGORA: 'Vale no Combina Agora', PROPOSTAS: 'Vale ao aceitar uma proposta', AMBOS: 'Vale no Agora e em propostas' };

/**
 * Cupons do organizador (f9-02: `GET /cupons/meus`), a partir do Perfil. O fornecedor tem a tela dele, de criar cupons.
 * O código se usa no "Finalizar pedido" do Agora ou no aceite da proposta.
 */
export default async function Cupons() {
  const usuario = await exigirUsuario();
  if (usuario.perfil === 'FORNECEDOR') redirect('/fornecedor/cupons');
  if (usuario.perfil === 'ADMIN') redirect('/admin/cupons');
  const r = await chamarApi<Cupom[]>('/cupons/meus');
  const cupons = r.ok ? (r.dados ?? []).filter((c) => c.ativo) : [];

  return (
    <Pagina titulo="Cupons" descricao="Digite o código no Finalizar pedido do Agora ou ao aceitar uma proposta.">
      {!r.ok ? (
        <Vazio icone="alerta">Não foi possível carregar os cupons agora. Puxe a tela para baixo para tentar de novo.</Vazio>
      ) : cupons.length === 0 ? (
        <Vazio icone="cupom" acao={<Link href="/agora" className={classeBotao}>Ver quem está aberto</Link>}>
          Você ainda não tem cupons. Eles chegam pelas lojas do Agora e pelo programa de indicação.
        </Vazio>
      ) : (
        <ul aria-label="Seus cupons" className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {cupons.map((c) => (
            <li key={c.id} className="flex items-center gap-4 rounded-[24px] bg-combina-surface p-4 shadow-card">
              <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary-dark">
                <Icone nome="cupom" tamanho={26} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-lg font-bold tabular-nums">{c.tipo === 'PERCENTUAL' ? `${Number(c.valor)}% de desconto` : `${formatarBRL(c.valor)} de desconto`}</span>
                <span className="text-sm text-combina-text-subtle">
                  {ONDE_VALE[c.escopo]}
                  {c.minimoPedido ? `, a partir de ${formatarBRL(c.minimoPedido)}` : ''}
                </span>
                {c.validoAte ? <span className="text-[13px] text-combina-text-muted">Até {formatarData(c.validoAte, false)}</span> : null}
              </span>
              <span className="shrink-0 rounded-xl border-[1.5px] border-dashed border-combina-primary px-3 py-2 font-mono text-sm font-bold tracking-wide text-combina-primary-dark">{c.codigo}</span>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
