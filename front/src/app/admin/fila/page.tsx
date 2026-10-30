import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Selo, Vazio, classeBotaoSecundario, lerPagina } from '@/components/ui/blocos';
import { decidirVerificacao } from '@/features/verificacao/actions';
import { FormDecisaoVerificacao } from '@/features/verificacao/form-decisao';
import { PRIORIDADES, TIPOS_FILA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { ItemFilaAdmin, Pagina as PaginaApi } from '@/types/dominio';

export const metadata = { title: 'Fila de moderação' };

const COR = { ALTA: 'vermelho', MEDIA: 'amarelo', BAIXA: 'cinza' } as const;
const DESTINO = { DENUNCIA: '/admin/denuncias', OCORRENCIA: '/admin/ocorrencias', FORNECEDOR_PENDENTE: '/admin/fornecedores', VERIFICACAO: '' } as const;

const chip = (ativo: boolean) => `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${ativo ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white'}`;

/** Tudo o que espera decisão da equipe numa fila só, da prioridade mais alta para a mais baixa. */
export default async function Fila({ searchParams }: { searchParams: Promise<{ tipo?: string; prioridade?: string; pagina?: string }> }) {
  const f = await searchParams;
  const tipo = f.tipo && f.tipo in TIPOS_FILA ? f.tipo : undefined;
  const prioridade = f.prioridade && f.prioridade in PRIORIDADES ? f.prioridade : undefined;
  const pagina = lerPagina(f.pagina);
  const r = await buscar<PaginaApi<ItemFilaAdmin> & { limite: number }>('/admin/fila', { query: { tipo, prioridade, pagina, limite: 20 } });
  const href = (t?: string, p?: string) => `/admin/fila?${new URLSearchParams({ ...(t ? { tipo: t } : {}), ...(p ? { prioridade: p } : {}) }).toString()}`;

  return (
    <Pagina titulo="Fila de moderação">
      <nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
        <Link href={href(undefined, prioridade)} aria-current={!tipo ? 'page' : undefined} className={chip(!tipo)}>Todos</Link>
        {Object.entries(TIPOS_FILA).map(([v, rotulo]) => (
          <Link key={v} href={href(v, prioridade)} aria-current={tipo === v ? 'page' : undefined} className={chip(tipo === v)}>{rotulo}</Link>
        ))}
      </nav>
      <nav aria-label="Filtrar por prioridade" className="flex flex-wrap gap-2">
        <Link href={href(tipo)} aria-current={!prioridade ? 'page' : undefined} className={chip(!prioridade)}>Qualquer prioridade</Link>
        {Object.entries(PRIORIDADES).map(([v, rotulo]) => (
          <Link key={v} href={href(tipo, v)} aria-current={prioridade === v ? 'page' : undefined} className={chip(prioridade === v)}>{rotulo}</Link>
        ))}
      </nav>

      {r.dados.length === 0 ? (
        <Vazio icone="check">Nada esperando decisão com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((i, n) => (
            <li key={`${i.tipo}-${i.id}`} className="anim-entrar flex flex-col gap-2 rounded-2xl bg-combina-surface p-4 shadow-card" style={{ ['--i' as string]: n }}>
              <div className="flex flex-wrap items-center gap-2">
                <Selo cor={COR[i.prioridade]}>Prioridade {PRIORIDADES[i.prioridade].toLowerCase()}</Selo>
                <Selo cor="azul">{TIPOS_FILA[i.tipo]}</Selo>
                <span className="text-xs text-combina-text-muted">{i.protocolo} · {formatarData(i.criadoEm)}</span>
              </div>
              <h2 className="text-base font-extrabold">{i.titulo}</h2>
              {i.descricao ? <p className="line-clamp-3 text-sm text-combina-text-subtle">{i.descricao}</p> : null}
              {i.solicitante?.nome ? <p className="text-xs text-combina-text-muted">Aberto por {i.solicitante.nome}</p> : null}
              {i.tipo === 'VERIFICACAO' ? (
                <FormDecisaoVerificacao acao={decidirVerificacao.bind(null, i.id)} />
              ) : (
                <Link href={DESTINO[i.tipo]} className={`${classeBotaoSecundario} self-start`}>Abrir {TIPOS_FILA[i.tipo].toLowerCase()}s</Link>
              )}
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/admin/fila" pagina={r.pagina} totalPaginas={r.totalPaginas} params={{ tipo, prioridade }} />
    </Pagina>
  );
}
