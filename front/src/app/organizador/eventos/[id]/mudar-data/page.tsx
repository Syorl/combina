import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { confirmarMudancaData, solicitarMudancaData } from '@/features/mudanca-data/actions';
import { FormConfirmar, FormNovaData } from '@/features/mudanca-data/formularios';
import { chamarApi } from '@/lib/api';
import { SITUACAO_MUDANCA_DATA, formatarBRL, formatarData, somarDecimais } from '@/lib/formatar';
import { notFound } from 'next/navigation';
import type { SituacaoMudancaData, SolicitacaoMudancaData } from '@/types/dominio';

export const metadata = { title: 'Mudar a data' };

const COR: Record<SituacaoMudancaData, 'amarelo' | 'verde' | 'vermelho' | 'azul'> = {
  PENDENTE: 'amarelo',
  DISPONIVEL: 'verde',
  DISPONIVEL_COM_CUSTO: 'azul',
  INDISPONIVEL: 'vermelho',
};

export default async function MudarData({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  if (!evento.souDono) notFound();
  // Sem pedido em aberto a API devolve corpo vazio (dados nulos): é o estado "propor nova data".
  const r = await chamarApi<SolicitacaoMudancaData>(`/eventos/${evento.id}/solicitacao-mudanca-data`);
  const pedido = r.ok ? r.dados : null;
  const pendentes = pedido?.respostas.filter((x) => x.situacao === 'PENDENTE').length ?? 0;
  const comCusto = pedido?.respostas.filter((x) => x.situacao === 'DISPONIVEL_COM_CUSTO') ?? [];
  const indisponiveis = pedido?.respostas.filter((x) => x.situacao === 'INDISPONIVEL') ?? [];

  return (
    <Pagina titulo={`Mudar a data: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Mudar a data' }}>
      <AbasEvento evento={evento} atual="resumo" />

      {!pedido ? (
        <Secao titulo="Propor uma nova data">
          {evento.status !== 'ATIVO' ? (
            <Vazio icone="calendario">Evento cancelado não permite mudar a data.</Vazio>
          ) : (
            <>
              <p className="text-sm">Os fornecedores já contratados (ou com data pré-reservada) serão consultados antes de qualquer mudança.</p>
              <FormNovaData acao={solicitarMudancaData.bind(null, evento.id)} />
            </>
          )}
        </Secao>
      ) : (
        <>
          <Secao titulo="Pedido em andamento">
            <Dados
              itens={[
                ['Data atual', formatarData(pedido.dataAtual)],
                ['Nova data proposta', <strong key="n">{formatarData(pedido.novaDataProposta)}</strong>],
                ['Prazo dos fornecedores', formatarData(pedido.prazoRespostaEm)],
              ]}
            />
          </Secao>

          <Secao titulo="Respostas dos fornecedores">
            <ul className="flex flex-col gap-3">
              {pedido.respostas.map((x) => (
                <li key={x.id} className="flex flex-col gap-1 rounded-xl border border-combina-border-base p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold">{x.perfilFornecedor.nomeComercial}</p>
                    <Selo cor={COR[x.situacao]}>{SITUACAO_MUDANCA_DATA[x.situacao]}</Selo>
                  </div>
                  {x.situacao === 'DISPONIVEL_COM_CUSTO' ? <p className="text-sm">Custo extra: <strong>{formatarBRL(x.custoAdicional)}</strong></p> : null}
                  {x.observacao ? <p className="text-sm text-combina-text-subtle">“{x.observacao}”</p> : null}
                  <Link href={`/organizador/contratacoes/${x.contratacaoId}`} className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Ver contratação</Link>
                </li>
              ))}
            </ul>
            {comCusto.length > 0 ? (
              <p className="rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">
                Custos extras somam <strong>{formatarBRL(somarDecimais(...comCusto.map((x) => x.custoAdicional)))}</strong>.
              </p>
            ) : null}
          </Secao>

          <Secao titulo="Confirmar">
            <FormConfirmar
              acao={confirmarMudancaData.bind(null, evento.id)}
              temCusto={comCusto.length > 0}
              temIndisponivel={indisponiveis.length > 0}
              pendentes={pendentes}
            />
          </Secao>
        </>
      )}
      <Link href={`/organizador/eventos/${evento.id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>← Voltar ao evento</Link>
    </Pagina>
  );
}
