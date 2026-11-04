import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { STATUS_OCORRENCIA, TIPOS_OCORRENCIA, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUsuario } from '@/lib/servidor';
import type { OcorrenciaResumo, Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Minhas ocorrências' };

const COR = { ABERTA: 'amarelo', EM_ANALISE: 'azul', RESOLVIDA: 'verde' } as const;
const chip = (ativo: boolean) => `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${ativo ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white'}`;

/** Ocorrências em que você é parte (como organizador ou fornecedor), com o valor congelado de cada uma. */
export default async function MinhasOcorrencias({ searchParams }: { searchParams: Promise<{ status?: string; pagina?: string }> }) {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const f = await searchParams;
  const status = f.status && f.status in STATUS_OCORRENCIA ? f.status : undefined;
  const pagina = lerPagina(f.pagina);
  const r = await buscar<PaginaApi<OcorrenciaResumo>>('/ocorrencias', { query: { status, pagina } });
  return (
    <Pagina titulo="Minhas ocorrências">
      <nav aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        <Link href="/ocorrencias" aria-current={!status ? 'page' : undefined} className={chip(!status)}>Todas</Link>
        {Object.entries(STATUS_OCORRENCIA).map(([v, rotulo]) => (
          <Link key={v} href={`/ocorrencias?status=${v}`} aria-current={status === v ? 'page' : undefined} className={chip(status === v)}>{rotulo}</Link>
        ))}
      </nav>
      {r.dados.length === 0 ? (
        <Vazio icone="escudo">Nenhuma ocorrência por aqui. Se algo der errado num evento, você pode abrir uma na página da contratação, até 7 dias depois.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((o, i) => (
            <li key={o.id} className="anim-entrar flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-combina-surface p-4 shadow-card" style={{ ['--i' as string]: i }}>
              <div>
                <Link href={`/ocorrencias/${o.id}`} className={`${classeLink} inline-flex min-h-11 items-center font-bold`}>{o.protocolo} · {TIPOS_OCORRENCIA[o.tipo]}</Link>
                <p className="text-sm text-combina-text-muted">
                  {o.contratacao.evento.nome} · {o.contratacao.perfilFornecedor.nomeComercial} · {formatarData(o.criadoEm, false)}
                </p>
                {Number(o.valorCongelado) > 0 ? <p className="text-xs font-semibold">{formatarBRL(o.valorCongelado)} congelado</p> : null}
              </div>
              <Selo cor={COR[o.status]}>{STATUS_OCORRENCIA[o.status]}</Selo>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/ocorrencias" pagina={r.pagina} totalPaginas={r.totalPaginas} params={{ status }} />
    </Pagina>
  );
}
