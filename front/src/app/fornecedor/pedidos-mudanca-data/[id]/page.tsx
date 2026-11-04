import Link from 'next/link';
import { AbrirFolha } from '@/components/ui/abrir-folha';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Selo, classeLink } from '@/components/ui/blocos';
import { responderMudancaData } from '@/features/mudanca-data/actions';
import { FormRespostaData } from '@/features/mudanca-data/formularios';
import { SITUACAO_MUDANCA_DATA, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { PedidoMudancaData } from '@/types/dominio';

export const metadata = { title: 'Pedido de mudança de data' };

export default async function PedidoMudancaDataPagina({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const p = await buscar<PedidoMudancaData>(`/fornecedores/pedidos-mudanca-data/${id}`);
  const s = p.solicitacaoMudanca;
  const aberto = s.status === 'PENDENTE' && p.situacao === 'PENDENTE';

  return (
    <Pagina titulo="Pedido de mudança de data">
      <Secao titulo={s.evento.nome}>
        <Dados
          itens={[
            ['Organizador', s.evento.organizador.nome],
            ['Data atual', formatarData(s.dataAtual)],
            ['Nova data proposta', <strong key="n">{formatarData(s.novaDataProposta)}</strong>],
            ['Prazo para responder', formatarData(s.prazoRespostaEm)],
            ['Seu contrato', formatarBRL(p.contratacao.valor)],
            ['Situação do pedido', s.status === 'PENDENTE' ? 'Em aberto' : s.status === 'CONFIRMADA' ? 'Data alterada' : s.status === 'CANCELADA' ? 'Cancelado' : 'Expirado'],
          ]}
        />
      </Secao>

      {aberto ? (
        <Secao titulo="Sua resposta">
          <div>
            <AbrirFolha rotulo="Responder ao pedido" icone="calendario" variante="primario">
              <FormRespostaData acao={responderMudancaData.bind(null, id)} />
            </AbrirFolha>
          </div>
        </Secao>
      ) : (
        <Secao titulo="Sua resposta">
          <p className="text-sm">
            <Selo cor={p.situacao === 'INDISPONIVEL' ? 'vermelho' : p.situacao === 'PENDENTE' ? 'amarelo' : 'verde'}>{SITUACAO_MUDANCA_DATA[p.situacao]}</Selo>
            {p.situacao === 'DISPONIVEL_COM_CUSTO' ? ` · custo extra ${formatarBRL(p.custoAdicional)}` : ''}
          </p>
          {p.observacao ? <p className="text-sm text-combina-text-subtle">“{p.observacao}”</p> : null}
          {p.respondidoEm ? <p className="text-xs text-combina-text-muted">Respondido em {formatarData(p.respondidoEm)}</p> : null}
        </Secao>
      )}
      <Link href="/fornecedor/pedidos-mudanca-data" className={`${classeLink} inline-flex min-h-11 items-center`}>← Todos os pedidos de mudança de data</Link>
    </Pagina>
  );
}
