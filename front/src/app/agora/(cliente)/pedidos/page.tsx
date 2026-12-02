import type { Metadata } from 'next';
import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Vazio, classeBotao } from '@/components/ui/blocos';
import { Ingresso } from '@/components/ui/ingresso';
import { MODOS_AGORA, STATUS_PEDIDO_AGORA } from '@/features/agora/rotulos';
import { chamarApi } from '@/lib/api';
import { formatarBRL, formatarData } from '@/lib/formatar';
import { normalizarPedidos } from '@/features/agora/normalizar';
import type { StatusPedidoAgora } from '@/types/agora-cliente';

export const metadata: Metadata = { title: 'Meus pedidos Agora' };

const COR: Record<StatusPedidoAgora, string> = {
  AGUARDANDO: 'bg-combina-warning-bg text-combina-warning-text',
  ACEITO: 'bg-combina-info-bg text-combina-info-text',
  PREPARANDO: 'bg-combina-info-bg text-combina-info-text',
  A_CAMINHO: 'bg-combina-primary-light text-combina-primary-dark',
  PRONTO: 'bg-combina-primary-light text-combina-primary-dark',
  CONCLUIDO: 'bg-combina-success-bg text-combina-success-text',
  RECUSADO: 'bg-combina-danger-bg text-combina-danger-text',
  EXPIRADO: 'bg-combina-background text-combina-text-muted',
  CANCELADO: 'bg-combina-background text-combina-text-muted',
};

export default async function MeusPedidosAgora() {
  const r = await chamarApi<unknown>('/agora/pedidos');
  const pedidos = normalizarPedidos(r.dados);
  return (
    <Pagina
      titulo="Meus pedidos Agora"
      // Uma ação principal por tela: com a lista vazia, quem chama é o próprio estado vazio.
      acoes={
        pedidos.length > 0 ? (
          <Link href="/agora" className={classeBotao}>
            Pedir agora
          </Link>
        ) : undefined
      }
    >
      {!r.ok ? (
        <p role="alert" className="rounded-[18px] border border-combina-danger-text/20 bg-combina-danger-bg p-4 text-sm text-combina-danger-text">
          {r.erro} Puxe a tela para baixo para tentar de novo.
        </p>
      ) : null}
      {r.ok && pedidos.length === 0 ? (
        <Vazio
          icone="caixa"
          acao={
            <Link href="/agora" className={classeBotao}>
              Ver quem está aberto
            </Link>
          }
        >
          Nenhum pedido ainda. Peça algo pra hoje em poucos toques.
        </Vazio>
      ) : null}
      <ul className="flex flex-col gap-3">
        {pedidos.map((p, i) => (
          <li key={p.id} className="anim-cascata" style={{ '--i': i } as React.CSSProperties}>
            <Ingresso
              href={`/agora/pedidos/${p.id}`}
              data={p.criadoEm}
              icone="raio"
              titulo={p.fornecedor?.nomeComercial ?? 'Pedido Agora'}
              detalhe={`${formatarData(p.criadoEm)}, ${MODOS_AGORA[p.modo] ?? p.modo}: ${(p.itens ?? []).map((x) => `${x.quantidade}× ${x.nome}`).join(', ')}`}
              valor={formatarBRL(p.total)}
              status={<span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${COR[p.status] ?? ''}`}>{STATUS_PEDIDO_AGORA[p.status] ?? p.status}</span>}
            />
          </li>
        ))}
      </ul>
    </Pagina>
  );
}
