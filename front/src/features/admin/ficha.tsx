import Link from 'next/link';
import { Secao, Vazio } from '@/components/ui/blocos';
import { STATUS_CONTRATACAO, STATUS_OCORRENCIA, formatarData } from '@/lib/formatar';
import { brl } from './tipos';
import type { AvaliacaoFicha, ContratacaoFicha, DenunciaFicha, OcorrenciaFicha, RegistroFicha, SessaoFicha } from './tipos-gestao';

const rotulo = (mapa: Record<string, string>, chave: string) => mapa[chave] ?? chave;
const linha = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm first:pt-0 last:pb-0';

function Lista({ vazio, children }: { vazio: string; children: React.ReactNode[] }) {
  if (children.length === 0) return <p className="text-sm text-combina-text-muted">{vazio}</p>;
  return <ul className="flex flex-col divide-y divide-combina-border-light">{children}</ul>;
}

export function ResumoContratacoes({ itens, mostrarFornecedor }: { itens: ContratacaoFicha[]; mostrarFornecedor?: boolean }) {
  return (
    <Secao titulo={`Contratações (${itens.length})`}>
      <Lista vazio="Nenhuma contratação.">
        {itens.slice(0, 10).map((c) => (
          <li key={c.id} className={linha}>
            <span className="flex min-w-0 flex-col">
              <Link href={`/admin/contratacoes?busca=${encodeURIComponent(c.evento.nome)}`} className="truncate font-bold text-combina-dark hover:underline">{c.evento.nome}</Link>
              <span className="text-combina-text-muted">
                {mostrarFornecedor && c.perfilFornecedor ? `${c.perfilFornecedor.nomeComercial} · ` : ''}
                {formatarData(c.evento.data, false)}
              </span>
            </span>
            <span className="flex items-center gap-3 tabular-nums">
              <span className="text-combina-text-muted">{rotulo(STATUS_CONTRATACAO as Record<string, string>, c.status)}</span>
              <strong>{brl(Number(c.valor))}</strong>
            </span>
          </li>
        ))}
      </Lista>
      {itens.length > 10 ? <p className="text-sm text-combina-text-muted">Mostrando as 10 mais recentes de {itens.length}.</p> : null}
    </Secao>
  );
}

export function ResumoAvaliacoes({ titulo, itens }: { titulo: string; itens: AvaliacaoFicha[] }) {
  return (
    <Secao titulo={`${titulo} (${itens.length})`}>
      <Lista vazio="Nenhuma avaliação.">
        {itens.slice(0, 5).map((a) => (
          <li key={a.id} className={linha}>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-bold tabular-nums">★ {Number(a.nota).toFixed(1).replace('.', ',')}{a.revelada ? '' : ' · ainda oculta'}</span>
              {a.comentario ? <span className="text-combina-text-subtle">{a.comentario}</span> : null}
            </span>
            <span className="text-combina-text-muted">{formatarData(a.criadoEm, false)}</span>
          </li>
        ))}
      </Lista>
    </Secao>
  );
}

export function ResumoDenuncias({ titulo, itens }: { titulo: string; itens: DenunciaFicha[] }) {
  return (
    <Secao titulo={`${titulo} (${itens.length})`}>
      <Lista vazio="Nenhuma denúncia.">
        {itens.slice(0, 5).map((d) => (
          <li key={d.id} className={linha}>
            <span className="min-w-0 flex-1">{d.motivo}</span>
            <span className="text-combina-text-muted">{d.status} · {formatarData(d.criadoEm, false)}</span>
          </li>
        ))}
      </Lista>
    </Secao>
  );
}

export function ResumoOcorrencias({ itens }: { itens: OcorrenciaFicha[] }) {
  return (
    <Secao titulo={`Ocorrências (${itens.length})`}>
      <Lista vazio="Nenhuma ocorrência.">
        {itens.slice(0, 5).map((o) => (
          <li key={o.id} className={linha}>
            <Link href="/admin/ocorrencias" className="font-bold tabular-nums hover:underline">{o.protocolo}</Link>
            <span className="text-combina-text-muted">{rotulo(STATUS_OCORRENCIA as Record<string, string>, o.status)} · {formatarData(o.criadoEm, false)}</span>
          </li>
        ))}
      </Lista>
    </Secao>
  );
}

export function ResumoSessoes({ itens, acao }: { itens: SessaoFicha[]; acao?: React.ReactNode }) {
  return (
    <Secao titulo={`Sessões ativas (${itens.length})`} acao={acao}>
      <Lista vazio="Nenhuma sessão ativa.">
        {itens.map((s) => (
          <li key={s.id} className={linha}>
            <span className="min-w-0 flex-1 truncate">{s.dispositivo ?? 'Dispositivo desconhecido'}</span>
            <span className="text-combina-text-muted">{s.ipMascarado ?? '—'} · visto em {formatarData(s.ultimaAtividadeEm)}</span>
          </li>
        ))}
      </Lista>
    </Secao>
  );
}

export function ResumoAuditoria({ itens }: { itens: RegistroFicha[] }) {
  return (
    <Secao titulo="Últimos registros de auditoria" acao={<Link href="/admin/auditoria" className="text-sm font-semibold text-combina-primary-dark underline underline-offset-2">Ver tudo</Link>}>
      {itens.length === 0 ? (
        <Vazio icone="olho">Sem registros recentes.</Vazio>
      ) : (
        <Lista vazio="">
          {itens.slice(0, 10).map((r) => (
            <li key={r.id} className={linha}>
              <span className="font-semibold">{r.acao}</span>
              <span className="text-combina-text-muted">{formatarData(r.criadoEm)}</span>
            </li>
          ))}
        </Lista>
      )}
    </Secao>
  );
}
