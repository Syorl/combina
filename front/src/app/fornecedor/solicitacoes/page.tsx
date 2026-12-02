import { Pagina } from '@/components/layout/pagina';
import { ItemLista, Paginacao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { SeloNota } from '@/components/ui/selo-nota';
import { STATUS_SOLICITACAO, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { Pagina as PaginaApi, Solicitacao } from '@/types/dominio';

export default async function SolicitacoesRecebidas({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const pagina = lerPagina((await searchParams).pagina);
  const resposta = await buscar<PaginaApi<Solicitacao>>('/solicitacoes/recebidas', { query: { pagina, porPagina: 10 } });
  return (
    <Pagina
      titulo="Pedidos recebidos"
      descricao={(() => {
        const pendentes = resposta.dados.filter((s) => s.status === 'PENDENTE').length;
        return pendentes > 0
          ? `${pendentes} ${pendentes === 1 ? 'pedido espera' : 'pedidos esperam'} a sua proposta. Responder em menos de 2 horas conta para o selo "Responde rápido".`
          : 'Os pedidos de orçamento dos organizadores chegam aqui. Responder rápido conta para o selo "Responde rápido".';
      })()}
    >
      {resposta.dados.length === 0 ? (
        <Vazio icone="documento">Nenhum pedido de orçamento recebido ainda. Perfis aprovados e com serviços cadastrados aparecem no marketplace.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {resposta.dados.map((s, i) => (
            <ItemLista
              key={s.id}
              href={`/fornecedor/solicitacoes/${s.id}`}
              indice={i}
              data={s.evento.data}
              titulo={s.evento.nome}
              detalhe={
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{s.evento.organizador?.nome ?? 'Organizador'}</span>
                  <SeloNota
                    media={s.evento.organizador?.notaMedia}
                    total={s.evento.organizador?.totalAvaliacoes}
                    novoNoCombina={s.evento.organizador?.novoNoCombina}
                    modo="compacto"
                    testId="selo-nota-cliente"
                  />
                  <span>· {s.evento.cidade}/{s.evento.uf}, pedido em {formatarData(s.criadoEm, false)}</span>
                </span>
              }
              status={<Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>}
            />
          ))}
        </ul>
      )}
      <Paginacao base="/fornecedor/solicitacoes" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} />
    </Pagina>
  );
}
