import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { criarGasto, definirOrcamento, excluirGasto } from '@/features/orcamento/actions';
import { FormGasto, FormOrcamento } from '@/features/orcamento/formularios';
import { CATEGORIAS, ehNegativo, formatarBRL, formatarDiaUTC, paraCampoBRL } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { GastoManual, ResumoOrcamento } from '@/types/dominio';

const positivo = (v: string) => v.replace(/^-/, '');

export default async function Orcamento({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  if (!evento.souDono) notFound();
  const [resumo, gastos] = await Promise.all([
    buscar<ResumoOrcamento>(`/eventos/${evento.id}/orcamento`),
    buscar<GastoManual[]>(`/eventos/${evento.id}/gastos`),
  ]);
  const estourou = ehNegativo(resumo.saldo);
  const ativo = evento.status === 'ATIVO';

  const inicial: Record<string, string> = { teto: paraCampoBRL(resumo.teto) };
  for (const c of resumo.categorias) if (c.teto) inicial[`teto_${c.categoria}`] = paraCampoBRL(c.teto);

  return (
    <Pagina titulo={`Orçamento: ${evento.nome}`}>
      <AbasEvento evento={evento} atual="orcamento" />

      <section
        aria-label="Resumo do orçamento"
        className={`flex flex-col gap-2 rounded-2xl border-2 p-4 ${estourou ? 'border-combina-danger-text/40 bg-combina-danger-bg' : 'border-combina-border-base bg-white'}`}
      >
        {estourou ? (
          <p role="alert" className="font-semibold text-combina-danger-text">
            Orçamento estourado em {formatarBRL(positivo(resumo.saldo as string))}.
          </p>
        ) : null}
        <Dados
          itens={[
            ['Teto', resumo.teto ? formatarBRL(resumo.teto) : 'Não definido'],
            ['Gasto total', formatarBRL(resumo.gastoTotal)],
            ['Saldo', resumo.saldo === null ? '—' : <strong key="s" className={estourou ? 'text-combina-danger-text' : 'text-combina-success-text'}>{formatarBRL(resumo.saldo)}</strong>],
          ]}
        />
        <p className="text-xs text-combina-text-muted">O gasto soma as contratações ativas (automático) e os gastos manuais lançados abaixo.</p>
      </section>

      {resumo.categorias.length > 0 ? (
        <Secao titulo="Por categoria">
          <ul className="flex flex-col gap-2">
            {resumo.categorias.map((c) => {
              const estouroCat = ehNegativo(c.saldo);
              return (
                <li key={c.categoria} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{CATEGORIAS[c.categoria]}</span>
                  <span>
                    Gasto {formatarBRL(c.gasto)}
                    {c.teto ? ` de ${formatarBRL(c.teto)}` : ' (sem teto)'}
                    {c.saldo !== null ? (
                      <>
                        {' '}
                        <Selo cor={estouroCat ? 'vermelho' : 'verde'}>
                          {estouroCat ? `Estourou ${formatarBRL(positivo(c.saldo))}` : `Saldo ${formatarBRL(c.saldo)}`}
                        </Selo>
                      </>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </Secao>
      ) : null}

      {ativo ? (
        <Secao titulo="Definir teto">
          <FormOrcamento acao={definirOrcamento.bind(null, evento.id)} inicial={inicial} />
        </Secao>
      ) : null}

      <Secao titulo="Gastos manuais">
        {gastos.length === 0 ? (
          <Vazio>Nenhum gasto lançado fora da plataforma.</Vazio>
        ) : (
          <ul className="flex flex-col gap-3">
            {gastos.map((g) => (
              <li key={g.id} className="flex flex-col gap-2 border-b border-combina-border-light pb-3 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{g.descricao} <span className="text-sm font-normal text-combina-text-muted">· {CATEGORIAS[g.categoria]}</span></p>
                  <p>{formatarBRL(g.valor)}</p>
                </div>
                <p className="text-sm text-combina-text-muted">{formatarDiaUTC(g.data)}</p>
                {ativo ? (
                  <div className="flex flex-wrap items-start gap-3">
                    <Link href={`/organizador/eventos/${evento.id}/orcamento/gastos/${g.id}`} className={classeLink}>Editar</Link>
                    <AcaoConfirmada acao={excluirGasto.bind(null, evento.id, g.id)} rotulo="Excluir" perigo confirmacao="Excluir este gasto?" />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {ativo ? (
        <Secao titulo="Lançar gasto">
          <FormGasto acao={criarGasto.bind(null, evento.id)} enviar="Lançar gasto" />
        </Secao>
      ) : null}
    </Pagina>
  );
}
