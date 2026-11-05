import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { CartaoNumero, Dados, Paginacao, Secao, Selo, Vazio, classeLink, lerPagina } from '@/components/ui/blocos';
import { restaurarModeracao } from '@/features/admin/actions';
import { FormDecisao } from '@/features/admin/form-decisao';
import { chamarApi } from '@/lib/api';
import { ALVOS_DENUNCIA, MOTIVOS_DENUNCIA, STATUS_DENUNCIA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type {
  AlvoDenuncia,
  DenunciaAdmin,
  ItemFilaAdmin,
  Pagina as PaginaApi,
  StatusDenuncia,
  UsuarioAdmin,
} from '@/types/dominio';

export const metadata = { title: 'Denúncias · Moderação' };

const COR: Record<StatusDenuncia, 'amarelo' | 'verde' | 'cinza'> = {
  ABERTA: 'amarelo',
  PROCEDENTE: 'verde',
  ARQUIVADA: 'cinza',
};

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${
    ativo
      ? 'border-combina-dark bg-combina-dark text-white'
      : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'
  }`;

function BlocoConteudoDenunciado({ denuncia }: { denuncia: DenunciaAdmin }) {
  const r = denuncia.resumoAlvo;
  if (!r) {
    return (
      <div className="rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm text-combina-text-muted">
        O conteúdo denunciado não está mais disponível.
      </div>
    );
  }

  if (denuncia.alvo === 'AVALIACAO') {
    const ocultada = r.ocultada === true;
    return (
      <div className="flex flex-col gap-1.5 rounded-xl border border-combina-border-base bg-combina-background p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">
            Conteúdo da avaliação · Nota {String(r.nota ?? '—')} de 5
          </span>
          <Selo cor={ocultada ? 'vermelho' : 'azul'}>
            {ocultada ? 'Conteúdo oculto' : 'Visível na loja'}
          </Selo>
        </div>
        <blockquote className="text-sm font-medium text-combina-dark">
          “{r.comentario ? String(r.comentario) : 'Avaliação sem comentário em texto.'}”
        </blockquote>
      </div>
    );
  }

  if (denuncia.alvo === 'MENSAGEM') {
    const ocultada = r.ocultada === true;
    return (
      <div className="flex flex-col gap-1.5 rounded-xl border border-combina-border-base bg-combina-background p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">
            Conteúdo da mensagem no chat
          </span>
          <Selo cor={ocultada ? 'vermelho' : 'azul'}>
            {ocultada ? 'Mensagem oculta' : 'Visível no chat'}
          </Selo>
        </div>
        <blockquote className="text-sm font-medium text-combina-dark">
          “{r.texto ? String(r.texto) : 'Mensagem oculta ou sem texto.'}”
        </blockquote>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 rounded-xl border border-combina-border-base bg-combina-background p-3.5">
      <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">
        Perfil denunciado
      </span>
      <p className="text-sm font-bold text-combina-dark">
        {String(r.nomeComercial ?? '—')} · {String(r.cidade ?? '')}/{String(r.uf ?? '')}
      </p>
      <p className="text-xs text-combina-text-subtle">
        Situação atual do perfil: <strong>{String(r.statusAprovacao ?? '—')}</strong>
      </p>
    </div>
  );
}

export default async function Denuncias({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; alvo?: string; pagina?: string }>;
}) {
  const f = await searchParams;
  const status = (f.status && f.status in STATUS_DENUNCIA ? f.status : 'ABERTA') as StatusDenuncia;
  const alvo = (f.alvo && f.alvo in ALVOS_DENUNCIA ? f.alvo : undefined) as AlvoDenuncia | undefined;
  const pagina = lerPagina(f.pagina);

  const [
    resposta,
    contagemAberta,
    contagemProcedente,
    contagemArquivada,
    filaDenunciasRes,
    usuariosRes,
  ] = await Promise.all([
    buscar<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status, alvo, pagina, porPagina: 10 } }),
    buscar<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status: 'ABERTA', pagina: 1, porPagina: 1 } }),
    buscar<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status: 'PROCEDENTE', pagina: 1, porPagina: 1 } }),
    buscar<PaginaApi<DenunciaAdmin>>('/admin/denuncias', { query: { status: 'ARQUIVADA', pagina: 1, porPagina: 1 } }),
    chamarApi<PaginaApi<ItemFilaAdmin>>('/admin/fila', { query: { tipo: 'DENUNCIA', limite: 100 } }),
    chamarApi<PaginaApi<UsuarioAdmin>>('/admin/usuarios', { query: { pagina: 1, porPagina: 100 } }),
  ]);

  const mapaUsuarios = new Map<string, { nome: string; email?: string }>();
  if (usuariosRes.ok && usuariosRes.dados) {
    for (const u of usuariosRes.dados.dados) {
      mapaUsuarios.set(u.id, { nome: u.nome, email: u.email });
    }
  }
  const mapaSolicitantesPorDenuncia = new Map<string, { id: string; nome?: string; email?: string }>();
  if (filaDenunciasRes.ok && filaDenunciasRes.dados) {
    for (const item of filaDenunciasRes.dados.dados) {
      if (item.solicitante) {
        mapaSolicitantesPorDenuncia.set(item.id, item.solicitante);
        if (item.solicitante.nome) {
          mapaUsuarios.set(item.solicitante.id, {
            nome: item.solicitante.nome,
            email: item.solicitante.email,
          });
        }
      }
    }
  }

  const totaisPorStatus: Record<StatusDenuncia, number> = {
    ABERTA: contagemAberta.total,
    PROCEDENTE: contagemProcedente.total,
    ARQUIVADA: contagemArquivada.total,
  };

  const montarHref = (novoStatus: StatusDenuncia, novoAlvo?: AlvoDenuncia) => {
    const params = new URLSearchParams();
    params.set('status', novoStatus);
    if (novoAlvo) params.set('alvo', novoAlvo);
    return `/admin/denuncias?${params.toString()}`;
  };

  return (
    <Pagina titulo="Denúncias">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="status" aria-label="Contadores de denúncias">
        <CartaoNumero
          rotulo="Em análise"
          valor={totaisPorStatus.ABERTA}
          detalhe={totaisPorStatus.ABERTA === 1 ? '1 denúncia aberta' : `${totaisPorStatus.ABERTA} denúncias abertas`}
          cor={totaisPorStatus.ABERTA > 0 ? 'amarelo' : 'verde'}
        />
        <CartaoNumero
          rotulo="Procedentes"
          valor={totaisPorStatus.PROCEDENTE}
          detalhe="Ocultadas, suspensas ou advertidas"
          cor="verde"
        />
        <CartaoNumero
          rotulo="Arquivadas"
          valor={totaisPorStatus.ARQUIVADA}
          detalhe="Conteúdo mantido após revisão"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-combina-border-base bg-combina-surface p-4 shadow-card">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">Situação</span>
          <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
            {(Object.entries(STATUS_DENUNCIA) as Array<[StatusDenuncia, string]>).map(([valor, rotulo]) => (
              <Link
                key={valor}
                href={montarHref(valor, alvo)}
                aria-current={status === valor ? 'page' : undefined}
                className={chip(status === valor)}
              >
                <span>{rotulo}</span>
                <span className="rounded-full bg-combina-background/30 px-2 py-0.5 text-xs">
                  {totaisPorStatus[valor]}
                </span>
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-combina-text-muted">Tipo de conteúdo</span>
          <nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
            <Link
              href={montarHref(status, undefined)}
              aria-current={!alvo ? 'page' : undefined}
              className={chip(!alvo)}
            >
              Todos
            </Link>
            {(Object.entries(ALVOS_DENUNCIA) as Array<[AlvoDenuncia, string]>).map(([valor, rotulo]) => (
              <Link
                key={valor}
                href={montarHref(status, valor)}
                aria-current={alvo === valor ? 'page' : undefined}
                className={chip(alvo === valor)}
              >
                {rotulo}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {resposta.dados.length === 0 ? (
        <Vazio icone="alerta">Nenhuma denúncia encontrada com esses filtros.</Vazio>
      ) : (
        <ul className="flex flex-col gap-4">
          {resposta.dados.map((d) => {
            const ocultada = d.resumoAlvo?.ocultada === true;
            const solicitanteFila = mapaSolicitantesPorDenuncia.get(d.id);
            const usuarioDenunciante = d.denuncianteId ? mapaUsuarios.get(d.denuncianteId) : undefined;
            const nomeDenunciante = d.denunciante?.nome ?? solicitanteFila?.nome ?? usuarioDenunciante?.nome;
            const emailDenunciante = d.denunciante?.email ?? solicitanteFila?.email ?? usuarioDenunciante?.email;
            const quemDenunciou = nomeDenunciante
              ? `${nomeDenunciante}${emailDenunciante ? ` (${emailDenunciante})` : ''}`
              : (d.denuncianteId ?? '—');

            return (
              <li key={d.id}>
                <Secao titulo={`${ALVOS_DENUNCIA[d.alvo]} · ${MOTIVOS_DENUNCIA[d.motivo]}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Selo cor={COR[d.status]}>{STATUS_DENUNCIA[d.status]}</Selo>
                    <Selo cor="azul">{ALVOS_DENUNCIA[d.alvo]}</Selo>
                    <Selo cor={d.totalDenunciasAbertasDoAlvo > 1 ? 'vermelho' : 'cinza'}>
                      {d.totalDenunciasAbertasDoAlvo}{' '}
                      {d.totalDenunciasAbertasDoAlvo === 1 ? 'denúncia aberta' : 'denúncias abertas'} para este alvo
                    </Selo>
                  </div>

                  <BlocoConteudoDenunciado denuncia={d} />

                  <Dados
                    itens={[
                      ['Motivo', MOTIVOS_DENUNCIA[d.motivo]],
                      ['Quem denunciou', quemDenunciou],
                      ['Relato do denunciante', d.descricao ?? '—'],
                      ['Enviada em', formatarData(d.criadoEm)],
                      ...(d.decisao
                        ? ([
                            ['Decisão da moderação', d.decisao],
                            ...(d.decididaEm ? ([['Decidida em', formatarData(d.decididaEm)]] as Array<[string, string]>) : []),
                          ] as Array<[string, string]>)
                        : []),
                    ]}
                  />

                  {d.status === 'ABERTA' ? <FormDecisao denunciaId={d.id} alvo={d.alvo} /> : null}

                  {d.status === 'PROCEDENTE' && ocultada && d.alvo !== 'PERFIL_FORNECEDOR' ? (
                    <AcaoConfirmada
                      acao={restaurarModeracao.bind(null, d.alvo === 'AVALIACAO' ? 'avaliacoes' : 'mensagens', d.alvoId)}
                      rotulo="Restaurar conteúdo"
                      confirmacao="Restaurar este conteúdo? Ele voltará a aparecer para os usuários."
                    />
                  ) : null}
                </Secao>
              </li>
            );
          })}
        </ul>
      )}

      <Paginacao base="/admin/denuncias" pagina={resposta.pagina} totalPaginas={resposta.totalPaginas} params={{ status, alvo }} />
      <p className="text-sm"><Link href="/painel" className={classeLink}>← Painel</Link></p>
    </Pagina>
  );
}
