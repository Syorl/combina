import { Pagina } from '@/components/layout/pagina';
import { ItemLista, Selo, Vazio } from '@/components/ui/blocos';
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
    <Pagina titulo="Pedidos de mudança de data" descricao="Organizadores pedindo para mudar a data de um evento que você atende. No canhoto, a data nova proposta.">
      {ordenada.length === 0 ? (
        <Vazio icone="calendario">Nenhum pedido de mudança de data até agora. Quando um organizador pedir, você responde aqui se tem a nova data livre.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {ordenada.map((p, i) => (
            <ItemLista
              key={p.id}
              href={`/fornecedor/pedidos-mudanca-data/${p.id}`}
              indice={i}
              data={p.solicitacaoMudanca.novaDataProposta}
              titulo={p.solicitacaoMudanca.evento.nome}
              detalhe={`De ${formatarData(p.solicitacaoMudanca.dataAtual, false)} para ${formatarData(p.solicitacaoMudanca.novaDataProposta, false)} · ${p.solicitacaoMudanca.evento.organizador.nome}`}
              status={<Selo cor={COR[p.situacao]}>{SITUACAO_MUDANCA_DATA[p.situacao]}</Selo>}
            />
          ))}
        </ul>
      )}
    </Pagina>
  );
}
