import Link from 'next/link';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeBotao, classeLink } from '@/components/ui/blocos';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { aceitarProposta } from '@/features/solicitacoes/actions';
import { chamarApi } from '@/lib/api';
import { ehUuid, formatarBRL, formatarData } from '@/lib/formatar';
import type { PropostaComparada } from '@/types/dominio';

export const metadata = { title: 'Comparar propostas' };

const dinheiro = (n: number) => formatarBRL(n.toFixed(2));

const Lista = ({ itens }: { itens: string[] }) =>
  itens.length ? (
    <ul className="list-disc pl-4">{itens.map((i) => <li key={i}>{i}</li>)}</ul>
  ) : (
    <span className="text-combina-text-muted">Não detalhado</span>
  );

/** Comparador de 2 a 4 propostas do evento (lado a lado), com aceite a partir da própria comparação. */
export default async function Comparar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ids?: string | string[] }> }) {
  const evento = await contextoEvento((await params).id);
  const bruto = (await searchParams).ids;
  const ids = [...new Set((Array.isArray(bruto) ? bruto : [bruto ?? '']).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(ehUuid))];

  let propostas: PropostaComparada[] = [];
  let erro: string | null = null;
  if (ids.length < 2 || ids.length > 4) {
    erro = 'Escolha de 2 a 4 propostas para comparar.';
  } else {
    const r = await chamarApi<PropostaComparada[]>(`/eventos/${evento.id}/propostas/comparar`, { query: { ids: ids.join(',') } });
    if (r.ok && r.dados) propostas = r.dados;
    else erro = r.status === 400 || r.status === 404 ? 'Não foi possível comparar: as propostas precisam estar enviadas (sem resposta) e ser deste evento.' : (r.erro ?? 'Não foi possível comparar agora.');
  }
  const menor = propostas.length > 0 ? Math.min(...propostas.map((p) => p.valorTotal)) : 0;

  const linhas: Array<[string, (p: PropostaComparada) => React.ReactNode]> = [
    ['Valor total', (p) => (
      <span className="flex flex-wrap items-center gap-2">
        <strong className="text-lg">{dinheiro(p.valorTotal)}</strong>
        {p.valorTotal === menor && propostas.length > 1 ? <Selo cor="verde">menor preço</Selo> : null}
      </span>
    )],
    ['Sinal', (p) => `${dinheiro(p.valorSinal)} (${p.percentualSinal}%)`],
    ['Saldo', (p) => `${dinheiro(p.saldoRestante)}${p.dataVencimentoSaldo ? `, até ${formatarData(p.dataVencimentoSaldo, false)}` : ''}`],
    ['Proposta válida até', (p) => formatarData(p.validaAte, false)],
    ['O que está incluso', (p) => <Lista itens={p.itensInclusos} />],
    ['Não incluso', (p) => <Lista itens={p.itensNaoInclusos} />],
    ['Disponibilidade na data', (p) => p.fornecedor.disponibilidadeNaData],
    ['Avaliação', (p) => (p.fornecedor.notaMedia === null ? 'Sem avaliações' : `★ ${p.fornecedor.notaMedia.toFixed(1).replace('.', ',')} (${p.fornecedor.totalAvaliacoes})`)],
    ['Cancelamentos (90 dias)', (p) => (p.fornecedor.cancelamentos90Dias === 0 ? 'Nenhum' : String(p.fornecedor.cancelamentos90Dias))],
    ['Política de cancelamento', (p) => p.politicaCancelamento],
  ];

  return (
    <Pagina titulo={`Comparar propostas: ${evento.nome}`}>
      <AbasEvento evento={evento} atual="resumo" />
      {erro ? (
        <Vazio icone="alerta" acao={<Link href={`/organizador/eventos/${evento.id}`} className={classeBotao}>Escolher propostas</Link>}>{erro}</Vazio>
      ) : (
        <Secao titulo={`${propostas.length} propostas lado a lado`}>
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
              <caption className="sr-only">Comparação das propostas recebidas para {evento.nome}</caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-36 bg-combina-surface p-3 align-bottom text-xs font-bold uppercase text-combina-text-muted">Item</th>
                  {propostas.map((p) => (
                    <th key={p.id} scope="col" className="min-w-48 border-b border-combina-border-base p-3 align-top">
                      <LogoFornecedor logoUrl={p.fornecedor.fotoUrl} categoria={p.fornecedor.categoria} tamanho="mb-2 size-10" />
                      <span className="block text-base font-extrabold">{p.fornecedor.nomeComercial}</span>
                      <span className="block text-xs font-normal text-combina-text-muted">{p.fornecedor.cidade}/{p.fornecedor.uf}</span>
                      <Link href={`/organizador/marketplace/${p.fornecedor.id}`} className={`${classeLink} inline-flex min-h-11 items-center text-xs`}>Ver loja</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map(([rotulo, celula]) => (
                  <tr key={rotulo}>
                    <th scope="row" className="sticky left-0 z-10 border-b border-combina-border-light bg-combina-surface p-3 text-xs font-bold text-combina-text-muted">{rotulo}</th>
                    {propostas.map((p) => <td key={p.id} className="border-b border-combina-border-light p-3 align-top">{celula(p)}</td>)}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="sticky left-0 z-10 bg-combina-surface p-3 text-xs font-bold text-combina-text-muted">Decisão</th>
                  {propostas.map((p) => (
                    <td key={p.id} className="p-3 align-top">
                      <div className="flex flex-col gap-2">
                        <AcaoConfirmada
                          acao={aceitarProposta.bind(null, p.id)}
                          rotulo="Aceitar proposta"
                          confirmacao={`Aceitar a proposta de ${p.fornecedor.nomeComercial} (${dinheiro(p.valorTotal)})? A data fica pré-reservada por 48 horas para você pagar o sinal de ${dinheiro(p.valorSinal)}. Pagamento simulado.`}
                        />
                        <Link href={`/organizador/solicitacoes/${p.solicitacaoId}`} className={`${classeLink} inline-flex min-h-11 items-center text-xs`}>Abrir conversa e proposta</Link>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Secao>
      )}
      <Link href={`/organizador/eventos/${evento.id}`} className={`${classeLink} inline-flex min-h-11 items-center`}>← Voltar ao evento</Link>
    </Pagina>
  );
}
