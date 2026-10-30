import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { decidirOcorrencia } from '@/features/ocorrencias/actions';
import { FormDecisao } from '@/features/ocorrencias/formularios';
import { DECISOES_OCORRENCIA, STATUS_OCORRENCIA, TIPOS_OCORRENCIA, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { OcorrenciaDaFila, Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Ocorrências' };

const COR = { ABERTA: 'amarelo', EM_ANALISE: 'azul', RESOLVIDA: 'verde' } as const;

/** Fila de ocorrências do admin: decide liberar, reembolsar ou acordo parcial, com confirmação que mostra o efeito financeiro. */
export default async function FilaOcorrencias({ searchParams }: { searchParams: Promise<{ status?: string; pagina?: string }> }) {
  const f = await searchParams;
  // Padrão "Pendentes": abertas + em análise (a ocorrência passa a "em análise" quando a outra parte responde).
  const status = f.status && f.status in STATUS_OCORRENCIA ? f.status : 'PENDENTES';
  const pagina = lerPagina(f.pagina);
  const consulta = async (st: string) => buscar<PaginaApi<OcorrenciaDaFila>>('/admin/ocorrencias', { query: { status: st, pagina } });
  const r =
    status === 'PENDENTES'
      ? await Promise.all([consulta('ABERTA'), consulta('EM_ANALISE')]).then(([a, b]): PaginaApi<OcorrenciaDaFila> => ({
          dados: [...a.dados, ...b.dados].sort((x, y) => y.criadoEm.localeCompare(x.criadoEm)),
          total: a.total + b.total,
          pagina,
          porPagina: a.porPagina,
          totalPaginas: Math.max(a.totalPaginas, b.totalPaginas),
        }))
      : await consulta(status);
  const abas: Array<[string, string]> = [['PENDENTES', 'Pendentes'], ...Object.entries(STATUS_OCORRENCIA)];

  return (
    <Pagina titulo="Ocorrências">
      <nav aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        {abas.map(([valor, rotulo]) => (
          <Link
            key={valor}
            href={`/admin/ocorrencias?status=${valor}`}
            aria-current={status === valor ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${status === valor ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white'}`}
          >
            {rotulo}
          </Link>
        ))}
      </nav>

      {r.dados.length === 0 ? (
        <Vazio icone="inbox">Nenhuma ocorrência {(abas.find(([v]) => v === status)?.[1] ?? '').toLowerCase()}.</Vazio>
      ) : (
        <ul className="flex flex-col gap-4">
          {r.dados.map((o) => (
            <li key={o.id}>
              <Secao titulo={`${o.protocolo} · ${TIPOS_OCORRENCIA[o.tipo]}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Selo cor={COR[o.status]}>{STATUS_OCORRENCIA[o.status]}</Selo>
                  <span className="text-sm text-combina-text-muted">{formatarData(o.criadoEm)}</span>
                </div>
                <Dados
                  itens={[
                    ['Evento', `${o.contratacao.evento.nome} · ${formatarData(o.contratacao.evento.data, false)}`],
                    ['Fornecedor', o.contratacao.perfilFornecedor.nomeComercial],
                    ['Valor do contrato', formatarBRL(o.contratacao.valor)],
                    ['Valor congelado', Number(o.valorCongelado ?? 0) > 0 ? `${formatarBRL(o.valorCongelado)} em custódia` : 'Nada em custódia'],
                    ['Aberta por', `${o.papelAutor === 'ORGANIZADOR' ? 'Organizador' : 'Fornecedor'}: ${o.autor.nome}`],
                    ['Descrição', o.descricao],
                    ...(o.evidenciasTexto ? ([['Evidências', o.evidenciasTexto]] as Array<[string, string]>) : []),
                    ['Resposta da outra parte', o.resposta ?? 'Ainda sem resposta'],
                    ...(o.decisao ? ([['Decisão', `${DECISOES_OCORRENCIA[o.decisao]}${o.percentualReembolso ? ` (${o.percentualReembolso}%)` : ''}`], ['Justificativa', o.decisaoJustificativa ?? '—']] as Array<[string, string]>) : []),
                  ]}
                />
                {o.historico && o.historico.length > 0 ? (
                  <details className="rounded-2xl bg-combina-background px-4 py-2 text-sm">
                    <summary className="min-h-11 cursor-pointer py-2 font-bold">Linha do tempo ({o.historico.length})</summary>
                    <ol className="flex flex-col gap-2 pb-2">
                      {o.historico.map((h) => (
                        <li key={h.id}><span className="text-xs text-combina-text-muted">{formatarData(h.criadoEm)}</span><br /><strong>{h.titulo}</strong>: {h.descricao}</li>
                      ))}
                    </ol>
                  </details>
                ) : null}
                {o.status !== 'RESOLVIDA' ? (
                  <FormDecisao acao={decidirOcorrencia.bind(null, o.id)} valor={o.contratacao.valor} protocolo={o.protocolo} />
                ) : (
                  <Link href="/admin/auditoria" className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Ver na auditoria</Link>
                )}
              </Secao>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/admin/ocorrencias" pagina={r.pagina} totalPaginas={r.totalPaginas} params={{ status }} />
    </Pagina>
  );
}
