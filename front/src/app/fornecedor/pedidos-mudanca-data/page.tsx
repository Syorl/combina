import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { SITUACAO_MUDANCA_DATA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { PedidoMudancaData } from '@/types/dominio';

export const metadata = { title: 'Pedidos de mudança de data' };

const COR = { PENDENTE: 'amarelo', DISPONIVEL: 'verde', DISPONIVEL_COM_CUSTO: 'azul', INDISPONIVEL: 'vermelho' } as const;

/** Todos os pedidos de organizadores para mudar a data de eventos que você atende, os abertos primeiro. */
export default async function Pedidos() {
  const lista = await buscar<PedidoMudancaData[]>('/fornecedores/pedidos-mudanca-data');
  const ordenada = [...lista].sort((a, b) => Number(b.situacao === 'PENDENTE') - Number(a.situacao === 'PENDENTE') || b.criadoEm.localeCompare(a.criadoEm));
  return (
    <Pagina titulo="Pedidos de mudança de data">
      {ordenada.length === 0 ? (
        <Vazio icone="calendario">Nenhum pedido de mudança de data até agora.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {ordenada.map((p, i) => (
            <li key={p.id} className="anim-entrar flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-combina-surface p-4 shadow-card" style={{ ['--i' as string]: i }}>
              <div>
                <Link href={`/fornecedor/pedidos-mudanca-data/${p.id}`} className={`${classeLink} inline-flex min-h-11 items-center font-bold`}>{p.solicitacaoMudanca.evento.nome}</Link>
                <p className="text-sm text-combina-text-muted">
                  {formatarData(p.solicitacaoMudanca.dataAtual, false)} → {formatarData(p.solicitacaoMudanca.novaDataProposta, false)} · {p.solicitacaoMudanca.evento.organizador.nome}
                </p>
              </div>
              <Selo cor={COR[p.situacao]}>{SITUACAO_MUDANCA_DATA[p.situacao]}</Selo>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}
