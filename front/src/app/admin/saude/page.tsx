import { Pagina } from '@/components/layout/pagina';
import { Secao, Selo, Vazio } from '@/components/ui/blocos';
import type { Saude, StatusSaude } from '@/features/admin/tipos-gestao';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Saúde do sistema · Admin' };
export const dynamic = 'force-dynamic';

const ROTULO: Record<StatusSaude, string> = { OPERACIONAL: 'Operacional', DEGRADADO: 'Degradado', DESLIGADO: 'Desligado', ERRO: 'Com erro' };
const COR: Record<StatusSaude, 'verde' | 'amarelo' | 'vermelho' | 'cinza'> = { OPERACIONAL: 'verde', DEGRADADO: 'amarelo', DESLIGADO: 'cinza', ERRO: 'vermelho' };
const BORDA: Record<StatusSaude, string> = { OPERACIONAL: 'bg-combina-success-text', DEGRADADO: 'bg-combina-warning-text', DESLIGADO: 'bg-combina-text-muted', ERRO: 'bg-combina-danger-text' };

/** Semáforo: cor + palavra + ponto (o estado nunca depende só da cor). */
function Semaforo({ nome, status, detalhe }: { nome: string; status: StatusSaude; detalhe: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-combina-text-muted">{nome}</span>
        <span className={`size-3 rounded-full ${BORDA[status]}`} aria-hidden="true" />
      </div>
      <Selo cor={COR[status]}>{ROTULO[status]}</Selo>
      <span className="text-xs leading-4 text-combina-text-subtle">{detalhe}</span>
    </div>
  );
}

export default async function SaudeSistema() {
  const s = await buscar<Saude>('/admin/saude');
  const rotinasComFalha = s.rotinas.filter((r) => r.status === 'FALHA');
  return (
    <Pagina titulo="Saúde do sistema" descricao={`Verificado em ${formatarData(s.timestamp)}. Recarregue a página para medir de novo.`}>
      <Secao titulo="Situação geral" acao={<Selo cor={COR[s.statusGeral]}>{ROTULO[s.statusGeral]}</Selo>}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Semaforo nome="Banco de dados" status={s.banco.status} detalhe={`Resposta em ${s.banco.latenciaMs} ms (acima de 500 ms é lento)`} />
          <Semaforo nome="E-mail" status={s.email.status} detalhe={s.email.modo === 'simulado' ? 'Modo simulado: nada é enviado de verdade' : `Modo ${s.email.modo}`} />
          <Semaforo nome="Notificações push" status={s.push.status} detalhe={s.push.configurado ? 'Chaves configuradas' : 'Sem chaves VAPID: push desligado'} />
          <Semaforo nome="Localização" status={s.geocodificacao.status} detalhe={s.geocodificacao.status === 'OPERACIONAL' ? 'Busca de endereços ligada' : 'Busca de endereços desligada'} />
        </div>
      </Secao>

      <Secao titulo="Rotinas automáticas" descricao="Última execução de cada tarefa agendada." acao={rotinasComFalha.length > 0 ? <Selo cor="vermelho">{rotinasComFalha.length} com falha</Selo> : undefined}>
        {s.rotinas.length === 0 ? (
          <p className="text-sm text-combina-text-muted">Nenhuma rotina rodou ainda.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {s.rotinas.map((r) => (
              <li key={r.nomeRotina} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm first:pt-0 last:pb-0">
                <span className="flex min-w-0 flex-col">
                  <span className="font-bold text-combina-dark">{r.nomeRotina}</span>
                  {r.erro ? <span className="text-combina-danger-text">{r.erro}</span> : null}
                </span>
                <span className="flex items-center gap-3 text-combina-text-muted">
                  {formatarData(r.iniciadoEm)} · {r.duracaoMs} ms
                  <Selo cor={r.status === 'SUCESSO' ? 'verde' : 'vermelho'}>{r.status === 'SUCESSO' ? 'Sucesso' : 'Falha'}</Selo>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Últimos erros" descricao="Erros recentes da API, sem dados pessoais.">
        {s.ultimosErros.length === 0 ? (
          <Vazio icone="escudo">Nenhum erro recente.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {s.ultimosErros.map((e) => (
              <li key={e.id} className="flex flex-col gap-0.5 py-2.5 text-sm first:pt-0 last:pb-0">
                <span className="flex flex-wrap items-center gap-2">
                  <Selo cor={e.status >= 500 ? 'vermelho' : 'amarelo'}>{e.status}</Selo>
                  <span className="font-bold tabular-nums">{e.metodo} {e.rota}</span>
                  <span className="text-combina-text-muted">{formatarData(e.hora)}</span>
                </span>
                <span className="text-combina-text-subtle">{e.mensagem}</span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </Pagina>
  );
}
