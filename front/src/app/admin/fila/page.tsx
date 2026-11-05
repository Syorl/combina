import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { CartaoNumero, Dados, Paginacao, Selo, Vazio, classeBotaoSecundario, lerPagina } from '@/components/ui/blocos';
import { FormDecisao } from '@/features/admin/form-decisao';
import { CartaoPedidoVerificacao, carregarLojasDosPedidos } from '@/features/admin/painel-verificacao';
import { chamarApi } from '@/lib/api';
import { ALVOS_DENUNCIA, MOTIVOS_DENUNCIA, PRIORIDADES, TIPOS_FILA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type {
  AlvoDenuncia,
  DenunciaAdmin,
  ItemFilaAdmin,
  MotivoDenuncia,
  Pagina as PaginaApi,
} from '@/types/dominio';

export const metadata = { title: 'Fila de moderação' };

const COR = { ALTA: 'vermelho', MEDIA: 'amarelo', BAIXA: 'cinza' } as const;
const DESTINO = {
  DENUNCIA: '/admin/denuncias',
  OCORRENCIA: '/admin/ocorrencias',
  FORNECEDOR_PENDENTE: '/admin/fornecedores',
  VERIFICACAO: '/admin/fornecedores',
} as const;

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${
    ativo
      ? 'border-combina-dark bg-combina-dark text-white'
      : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'
  }`;

/** Tudo o que espera decisão da equipe numa fila só, da prioridade mais alta para a mais baixa. */
export default async function Fila({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; prioridade?: string; pagina?: string }>;
}) {
  const f = await searchParams;
  const tipo = f.tipo && f.tipo in TIPOS_FILA ? f.tipo : undefined;
  const prioridade = f.prioridade && f.prioridade in PRIORIDADES ? f.prioridade : undefined;
  const pagina = lerPagina(f.pagina);

  const [r, todasRes, denunciasAbertasRes] = await Promise.all([
    buscar<PaginaApi<ItemFilaAdmin> & { limite: number }>('/admin/fila', {
      query: { tipo, prioridade, pagina, limite: 20 },
    }),
    chamarApi<PaginaApi<ItemFilaAdmin>>('/admin/fila', { query: { pagina: 1, limite: 100 } }),
    chamarApi<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status: 'ABERTA', pagina: 1, porPagina: 50 } }),
  ]);

  const todosItens = todasRes.ok && todasRes.dados ? todasRes.dados.dados : r.dados;
  const contadoresTipo: Record<keyof typeof TIPOS_FILA, number> = {
    DENUNCIA: todosItens.filter((i) => i.tipo === 'DENUNCIA').length,
    VERIFICACAO: todosItens.filter((i) => i.tipo === 'VERIFICACAO').length,
    OCORRENCIA: todosItens.filter((i) => i.tipo === 'OCORRENCIA').length,
    FORNECEDOR_PENDENTE: todosItens.filter((i) => i.tipo === 'FORNECEDOR_PENDENTE').length,
  };

  const mapaDenuncias = new Map<string, DenunciaAdmin>();
  if (denunciasAbertasRes.ok && denunciasAbertasRes.dados) {
    for (const d of denunciasAbertasRes.dados.dados) {
      mapaDenuncias.set(d.id, d);
    }
  }

  const itensVerificacao = r.dados.filter((i) => i.tipo === 'VERIFICACAO');
  const lojasPorId = await carregarLojasDosPedidos(itensVerificacao);

  const href = (t?: string, p?: string) => {
    const query = new URLSearchParams({
      ...(t ? { tipo: t } : {}),
      ...(p ? { prioridade: p } : {}),
    }).toString();
    return query ? `/admin/fila?${query}` : '/admin/fila';
  };

  return (
    <Pagina titulo="Fila de moderação">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="status" aria-label="Contadores da fila">
        <CartaoNumero
          rotulo="Total na fila"
          valor={todasRes.ok && todasRes.dados ? todasRes.dados.total : r.total}
          detalhe="Itens aguardando decisão"
          cor={r.total > 0 ? 'amarelo' : 'verde'}
        />
        <CartaoNumero
          rotulo="Denúncias"
          valor={contadoresTipo.DENUNCIA}
          detalhe="Avaliações, chat e perfis"
          cor={contadoresTipo.DENUNCIA > 0 ? 'vermelho' : 'verde'}
        />
        <CartaoNumero
          rotulo="Verificações"
          valor={contadoresTipo.VERIFICACAO}
          detalhe="Pedidos de selo Verificado"
        />
        <CartaoNumero
          rotulo="Ocorrências e lojas"
          valor={contadoresTipo.OCORRENCIA + contadoresTipo.FORNECEDOR_PENDENTE}
          detalhe="Disputas e cadastros"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-surface p-4 shadow-card">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">Tipo de item</span>
          <nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
            <Link href={href(undefined, prioridade)} aria-current={!tipo ? 'page' : undefined} className={chip(!tipo)}>
              Todos
            </Link>
            {(Object.entries(TIPOS_FILA) as Array<[keyof typeof TIPOS_FILA, string]>).map(([v, rotulo]) => (
              <Link
                key={v}
                href={href(v, prioridade)}
                aria-current={tipo === v ? 'page' : undefined}
                className={chip(tipo === v)}
              >
                <span>{rotulo}</span>
                <span className="rounded-full bg-combina-background/30 px-2 py-0.5 text-xs">
                  {contadoresTipo[v]}
                </span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">Prioridade</span>
          <nav aria-label="Filtrar por prioridade" className="flex flex-wrap gap-2">
            <Link href={href(tipo)} aria-current={!prioridade ? 'page' : undefined} className={chip(!prioridade)}>
              Qualquer prioridade
            </Link>
            {Object.entries(PRIORIDADES).map(([v, rotulo]) => (
              <Link
                key={v}
                href={href(tipo, v)}
                aria-current={prioridade === v ? 'page' : undefined}
                className={chip(prioridade === v)}
              >
                {rotulo}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {r.dados.length === 0 ? (
        <Vazio icone="check">Nada esperando decisão com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((i, n) => {
            if (i.tipo === 'VERIFICACAO') {
              const idLoja = typeof i.dados?.perfilFornecedorId === 'string' ? i.dados.perfilFornecedorId : '';
              return (
                <li key={`${i.tipo}-${i.id}`} className="anim-entrar" style={{ ['--i' as string]: n }}>
                  <CartaoPedidoVerificacao item={i} loja={lojasPorId[idLoja]} />
                </li>
              );
            }

            const denunciaDetalhe = i.tipo === 'DENUNCIA' ? mapaDenuncias.get(i.id) : undefined;
            const alvoDenuncia = (
              denunciaDetalhe?.alvo ??
              (typeof i.dados?.alvo === 'string' && i.dados.alvo in ALVOS_DENUNCIA ? i.dados.alvo : 'AVALIACAO')
            ) as AlvoDenuncia;
            const motivoDenuncia = (
              denunciaDetalhe?.motivo ??
              (typeof i.dados?.motivo === 'string' && i.dados.motivo in MOTIVOS_DENUNCIA ? i.dados.motivo : 'OUTRO')
            ) as MotivoDenuncia;
            const resumoAlvo = denunciaDetalhe?.resumoAlvo;

            return (
              <li
                key={`${i.tipo}-${i.id}`}
                className="anim-entrar flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-surface p-4 shadow-card"
                style={{ ['--i' as string]: n }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Selo cor={COR[i.prioridade]}>Prioridade {PRIORIDADES[i.prioridade].toLowerCase()}</Selo>
                  <Selo cor="azul">{TIPOS_FILA[i.tipo]}</Selo>
                  <span className="text-xs text-combina-text-muted">
                    {i.protocolo} · {formatarData(i.criadoEm)}
                  </span>
                </div>

                <h2 className="text-base font-extrabold text-combina-dark">{i.titulo}</h2>

                {i.tipo === 'DENUNCIA' ? (
                  <>
                    {resumoAlvo ? (
                      <div className="rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm">
                        {alvoDenuncia === 'AVALIACAO' ? (
                          <p className="text-combina-dark">
                            <strong>Avaliação (nota {String(resumoAlvo.nota ?? '—')}/5):</strong>{' '}
                            “{resumoAlvo.comentario ? String(resumoAlvo.comentario) : 'Sem comentário'}”
                          </p>
                        ) : alvoDenuncia === 'MENSAGEM' ? (
                          <p className="text-combina-dark">
                            <strong>Mensagem no chat:</strong>{' '}
                            “{resumoAlvo.texto ? String(resumoAlvo.texto) : 'Sem texto'}”
                          </p>
                        ) : (
                          <p className="text-combina-dark">
                            <strong>Fornecedor:</strong> {String(resumoAlvo.nomeComercial ?? '—')} ({String(resumoAlvo.cidade ?? '')}/{String(resumoAlvo.uf ?? '')})
                          </p>
                        )}
                      </div>
                    ) : null}

                    <Dados
                      itens={[
                        ['Tipo', ALVOS_DENUNCIA[alvoDenuncia]],
                        ['Motivo', MOTIVOS_DENUNCIA[motivoDenuncia]],
                        [
                          'Quem denunciou',
                          i.solicitante?.nome
                            ? `${i.solicitante.nome}${i.solicitante.email ? ` (${i.solicitante.email})` : ''}`
                            : (denunciaDetalhe?.denuncianteId ?? '—'),
                        ],
                        ['Relato', i.descricao ?? denunciaDetalhe?.descricao ?? '—'],
                      ]}
                    />

                    <FormDecisao denunciaId={i.id} alvo={alvoDenuncia} />
                  </>
                ) : (
                  <>
                    {i.descricao ? <p className="line-clamp-3 text-sm text-combina-text-subtle">{i.descricao}</p> : null}
                    {i.solicitante?.nome ? (
                      <p className="text-xs text-combina-text-muted">
                        Aberto por {i.solicitante.nome}
                        {i.solicitante.email ? ` (${i.solicitante.email})` : ''}
                      </p>
                    ) : null}
                    <Link href={DESTINO[i.tipo]} className={`${classeBotaoSecundario} self-start`}>
                      Abrir {TIPOS_FILA[i.tipo].toLowerCase()}s
                    </Link>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Paginacao base="/admin/fila" pagina={r.pagina} totalPaginas={r.totalPaginas} params={{ tipo, prioridade }} />
    </Pagina>
  );
}
